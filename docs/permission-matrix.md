# Permission Matrix & CSRF Verification

Every mutation (Server Action or API route) enforces authentication, role, and ownership checks on the server. `src/proxy.ts` is only a first-filter redirect; real enforcement lives in `src/lib/permissions.ts`, `src/actions/*`, and `src/app/api/*`.

## Server Actions Matrix

| File | Action | STUDENT | INSTRUCTOR | REGISTRAR | ADMIN | Owner / Extra Rule |
| --- | --- | :---: | :---: | :---: | :---: | --- |
| `auth.ts` | `signUpAction` | Public | Public | Public | **Blocked** | Staff start `PENDING`; `ADMIN` refused; shared rate limit |
| `auth.ts` | `loginAction` | Public | Public | Public | Public | Shared rate limit + persistent lockout with growing delays |
| `auth.ts` | `forgotPasswordAction` | Public | Public | Public | Public | Never reveals if email exists; shared rate limit |
| `auth.ts` | `resetPasswordAction` | Public | Public | Public | Public | Single-use expiring token; revokes sessions; password policy |
| `auth.ts` | `logoutAction` | Own | Own | Own | Own | Ends Better Auth session |
| `security.ts` | `revokeSessionAction` | Own | Own | Own | Own | `WHERE id = sessionId AND userId = actor.id` |
| `security.ts` | `signOutEverywhereAction` | Own | Own | Own | Own | Deletes all sessions belonging to `actor.id` |
| `security.ts` | `changePasswordAction` | Own | Own | Own | Own | Verifies current password; password policy; revokes other sessions |
| `admin-users.ts` | `approveUserAction` | ❌ | ❌ | ❌ | ✅ | Audited (`USER_APPROVED`) |
| `admin-users.ts` | `deactivateUserAction` | ❌ | ❌ | ❌ | ✅ | Cannot deactivate self or last active admin; revokes sessions |
| `admin-users.ts` | `changeUserRoleAction` | ❌ | ❌ | ❌ | ✅ | Cannot demote self or last active admin |
| `records-holds.ts` | `updateStudentRecordAction` | ❌ | ❌ | ❌ | ✅ | Audited |
| `records-holds.ts` | `updateInstructorRecordAction` | ❌ | ❌ | ❌ | ✅ | Audited |
| `records-holds.ts` | `placeHoldAction` | ❌ | ❌ | ✅ | ✅ | Notifies student; audited |
| `records-holds.ts` | `releaseHoldAction` | ❌ | ❌ | ✅ | ✅ | Notifies student; audited |
| `offerings.ts` | All 6 offering/slot/instructor actions | ❌ | ❌ | ❌ | ✅ | Capacity >= registered count; clash warnings |
| `calendar.ts` | Create/update/delete events & policy | ❌ | ❌ | ✅ | ✅ | Zod validated; Ethiopian timezone (`Africa/Addis_Ababa`) |
| `registration-check.ts` | `checkSelectionEligibilityAction` | Own | ❌ | ❌ | ❌ | Scoped strictly to `user.id` |
| `registration.ts` | `confirmRegistrationAction` | Own | ❌ | ❌ | ❌ | Locked tx; shared rate limit; scoped to `user.id` |
| `registration.ts` | `reviewPendingRegistrationAction` | ❌ | Advisee | ✅ | ✅ | `requireOwnAdvisee` + atomic `PENDING` claim |
| `add-drop.ts` | `submitAddDropRequestAction` | Own | ❌ | ❌ | ❌ | Add/drop window; shared rate limit; scoped to `user.id` |
| `add-drop-approvals.ts` | `reviewAddDropAction` | ❌ | Advisee / Dept Head | ✅ | ✅ | Two-level order enforced; atomic status claims |
| `grades.ts` | `upsertGradeBandAction` / `deleteGradeBandAction` | ❌ | ❌ | ❌ | ✅ | Audited |
| `grades.ts` | `saveDraftGradesAction` | ❌ | Assigned | ✅ | ✅ | `requireOwnOffering`; locked sheets refused |
| `grade-workflow.ts` | `submitGradeSheetAction` | ❌ | Assigned | ✅ | ✅ | `requireOwnOffering`; locks sheet |
| `grade-workflow.ts` | `reviewGradeSheetAction` | ❌ | Dept Head | ✅ | ✅ | Active department head check |
| `grade-workflow.ts` | `publishGradeSheetAction` | ❌ | ❌ | ✅ | ✅ | Only `APPROVED` sheets |
| `grade-workflow.ts` | `requestGradeChangeAction` | ❌ | Assigned | ✅ | ✅ | `requireOwnOffering`; published grades only |
| `grade-workflow.ts` | `reviewGradeChangeAction` | ❌ | Dept Head | ✅ | ✅ | Active department head check |
| `announcements.ts` | Draft/publish/archive/delete draft | ❌ | ❌ | ✅ | ✅ | Future expiry enforced; XSS-safe text rendering |
| `feedback.ts` | `submitFeedbackAction` | Own | Own | Own | Own | Shared rate limit (3 per 5 min) |
| `feedback.ts` | `replyToFeedbackAction` / `updateFeedbackStatusAction` | ❌ | ❌ | ✅ | ✅ | Notifies submitter; keeps all responses |
| `notifications.ts` | `markNotificationReadAction` / `markAllNotificationsReadAction` | Own | Own | Own | Own | Scoped to `userId = actor.id` |

## API Route Handlers Matrix

| Route | Method | Allowed Roles | Protection |
| --- | --- | --- | --- |
| `/api/auth/[...all]` | GET/POST | Public / Session | Better Auth built-in Origin/CSRF check, bcrypt, `user.update.before`, 2FA plugin, rate limits |
| `/api/reports/grades` | GET | `STUDENT` | Ignores any `?studentId`; uses authenticated `user.id` only; 10 req/min shared rate limit |
| `/api/reports/export` | GET | `REGISTRAR`, `ADMIN` | `401` if unauthenticated, `403` otherwise; 10 req/min shared rate limit; audited |

## CSRF Protection
- **Next.js Server Actions:** Automatically protected against cross-site POSTs by Next.js Origin vs. Host header validation, plus `SameSite=Lax` cookies.
- **Better Auth Route Handler (`/api/auth/[...all]`):** Built-in Origin/CSRF validation against `BETTER_AUTH_URL`, plus `HttpOnly` + `SameSite=Lax` + production `Secure` cookies.
- **Report API Routes:** Read-only `GET` endpoints that never mutate state (aside from appending an audit log entry for PDF export).

## Append-Only Activity Log
- Database-level PostgreSQL triggers (`ActivityLog_append_only_update` and `ActivityLog_append_only_delete` in `prisma/migrations/20261223000000_p1_security_hardening/migration.sql`) raise an exception on any `UPDATE` or `DELETE` against `"ActivityLog"`.
- Recursive redaction (`redactSensitiveMetadata`) replaces `password`, `token`, `secret`, `authorization`, `cookie`, and `credential` keys with `"[REDACTED]"` on both write and read.
