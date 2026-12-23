# Production Readiness Audit (Phase P0)

> **Date:** 2026-12-23  
> **Scope:** Read-only audit of the entire JIT Student Registration System (`c:\Users\hp\Desktop\Projects\JIT`). No application code was changed.  
> **Requirements Reference:** `JIT_Student_Registration_System_Phased_Implementation_Plan.docx` (11 phases, 30 steps).  
> **Branching Warning:** At the time of this audit, no `production` branch exists locally or on `origin` (only `develop` at `b4c7e47`, `main` at `7ed2dee`, and `docs/git-workflow` at `bf2ce4e`). Create `production` before starting P1.

---

## 1. Feature Inventory vs. Requirements Plan

| Phase / Step | Feature | Status | Evidence / File(s) |
| --- | --- | --- | --- |
| 1.1 | Next.js App Router, TypeScript, ESLint, Git setup | **Complete** | `package.json`, `tsconfig.json`, `eslint.config.mjs`, `src/app/layout.tsx` |
| 1.2 | Tailwind v4, shadcn/ui, theme, shared layout, loading/error/not-found | **Complete** | `src/app/globals.css`, `src/components/ui/`, `src/app/loading.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx` |
| 1.3 | PostgreSQL, shared Prisma client, `.env.example`, scripts, setup guide | **Complete** | `src/lib/prisma.ts`, `.env.example`, `docs/setup-guide.md`, `scripts/check-db.ts` |
| 2.1 | Account & organization tables + single active semester constraint | **Complete** | `prisma/schema.prisma`, `prisma/migrations/20261217000000_account_and_organization_tables/migration.sql` |
| 2.2 | Course, registration, waitlist & grade tables | **Complete** | `prisma/schema.prisma`, `prisma/migrations/20261218000000_course_registration_grade_tables/migration.sql` |
| 2.3 | Remaining tables & idempotent demo seed | **Complete** (untested live) | `prisma/schema.prisma`, `prisma/migrations/20261218010000_remaining_tables/migration.sql`, `prisma/seed.ts` |
| 3.1 | Sign-up, login, logout, bcrypt sessions, role redirect | **Partial** | `src/lib/auth.ts`, `src/actions/auth.ts` (missing profile creation on sign-up; see §2) |
| 3.2 | Password reset, email verification, rate limits | **Partial** | `src/lib/auth.ts`, `src/lib/email.ts`, `src/lib/rate-limit.ts` (in-memory limiter; silent email skip in prod if unconfigured) |
| 3.3 | Permission module, ownership checks, admin activation, activity logs | **Complete** | `src/lib/permissions.ts`, `src/actions/admin-users.ts`, `src/lib/activity-log.ts` |
| 4.1 | Public homepage | **Complete** | `src/app/page.tsx` |
| 4.2 | Role dashboard layouts, menus, profile | **Complete** | `src/app/dashboard/layout.tsx`, `src/lib/navigation.ts`, `src/app/dashboard/profile/page.tsx` |
| 5.1 | Departments, academic years, semesters, advisor & head assignments UI/actions | **Missing** | No pages under `src/app/dashboard/admin/` or actions under `src/actions/` |
| 5.2 | Course catalog & prerequisites management with cycle detection | **Missing** | No pages under `src/app/dashboard/admin/` or actions under `src/actions/` |
| 5.3 | Offerings, schedules, capacity, instructors | **Complete** | `src/app/dashboard/admin/offerings/page.tsx`, `src/actions/offerings.ts`, `src/app/dashboard/instructor/offerings/page.tsx` |
| 5.4 | Academic calendar & registration policy (`Africa/Addis_Ababa`) | **Complete** | `src/app/dashboard/admin/calendar/page.tsx`, `src/actions/calendar.ts`, `src/lib/services/registration-window.ts` |
| 6.1 | Available courses & details for students | **Complete** | `src/app/dashboard/student/courses/page.tsx`, `src/app/dashboard/student/courses/[offeringId]/page.tsx`, `src/lib/services/available-courses.ts` |
| 6.2 | Registration rules (period, holds, prereqs, clashes, credits, seats) | **Complete** | `src/lib/services/registration-rules.ts`, `src/lib/services/registration-rules-core.ts` |
| 6.3 | Confirm registration, capacity lock, waitlist | **Partial** | `src/lib/services/registration-service.ts` (waitlist promotion omits credit-limit & clash re-checks) |
| 6.4 | Student history & registrar review with pagination | **Complete** | `src/app/dashboard/student/history/page.tsx`, `src/app/dashboard/registrar/registrations/page.tsx`, `src/lib/services/registration-history.ts` |
| 7.1 | In-app notifications & add/drop requests | **Complete** | `src/lib/services/notifications.ts`, `src/actions/notifications.ts`, `src/actions/add-drop.ts`, `src/app/dashboard/student/add-drop/page.tsx` |
| 7.2 | Two-level approval (advisor → department head) | **Complete** | `src/lib/services/add-drop-approvals.ts`, `src/actions/add-drop-approvals.ts`, `src/app/dashboard/instructor/approvals/page.tsx` |
| 8.1 | Grading scale config & draft grades | **Complete** (demo scale) | `src/app/dashboard/admin/grading-scale/page.tsx`, `src/actions/grades.ts`, `src/lib/services/grades.ts`, `src/app/dashboard/instructor/offerings/[offeringId]/grades/page.tsx` |
| 8.2 | Submit, head approve/return, publish, grade changes | **Complete** | `src/lib/services/grade-workflow.ts`, `src/actions/grade-workflow.ts`, `src/app/dashboard/instructor/grade-sheets/page.tsx` |
| 8.3 | Student grades, GPA/CGPA, PDF report | **Complete** | `src/app/dashboard/student/grades/page.tsx`, `src/lib/services/gpa-core.ts`, `src/lib/services/student-grades.ts`, `src/app/api/reports/grades/route.ts` |
| 9.1 | Announcements (draft, publish, expire, archive, XSS-safe) | **Complete** | `src/app/dashboard/registrar/announcements/page.tsx`, `src/actions/announcements.ts`, `src/components/shared/announcements-banner.tsx` |
| 9.2 | Feedback & responses with rate limit | **Complete** | `src/app/dashboard/feedback/page.tsx`, `src/app/dashboard/registrar/feedback/page.tsx`, `src/actions/feedback.ts` |
| 10.1 | Admin users, student/instructor records, academic holds | **Complete** | `src/app/dashboard/admin/page.tsx`, `src/app/dashboard/admin/records/page.tsx`, `src/app/dashboard/registrar/holds/page.tsx`, `src/actions/records-holds.ts` |
| 10.2 | Statistics, reports, PDF export, activity log viewer | **Complete** | `src/lib/services/reports.ts`, `src/app/api/reports/export/route.ts`, `src/app/dashboard/registrar/reports/page.tsx`, `src/app/dashboard/admin/logs/page.tsx` |
| 11.1 | Security review & fixes | **Complete** (code-level; live walkthrough pending) | `src/lib/auth.ts`, `src/actions/admin-users.ts`, `src/actions/registration.ts`, `src/lib/services/add-drop-approvals.ts`, `src/actions/calendar.ts` |
| 11.2 | Indexes, backup/restore scripts, load-test harness, docs | **Partial** (live DB drill & load test not run) | `prisma/migrations/20261222000000_performance_indexes/migration.sql`, `scripts/backup-db.ps1`, `scripts/backup-db.sh`, `scripts/load-test-registration.ts`, `docs/*.md` |

---

## 2. Bugs, Unfinished Screens & Fake / Hard-Coded Data

1. **Missing profile creation on self-sign-up (`src/actions/auth.ts`, `src/actions/admin-users.ts`)**  
   - When a `STUDENT` registers via `signUpAction`, only a `User` record is created; no `StudentProfile` is created. That student cannot browse department courses, register, or submit add/drop requests (`"No student profile is linked to your account."` in `src/lib/services/registration-rules.ts` and `src/lib/services/add-drop.ts`).
   - Similarly, staff sign-up / activation creates no `InstructorProfile` or `StaffProfile`.
2. **Missing Academic Setup screens (Steps 5.1 & 5.2)**  
   - No UI or Server Actions exist to manage `Department`, `AcademicYear`, `Semester` (including activating a semester), `AdvisorAssignment`, `DepartmentHeadAssignment`, `Course`, or `CoursePrerequisite` (with circular prerequisite detection).
3. **Waitlist promotion skips credit-limit and clash checks (`src/lib/services/registration-service.ts`)**  
   - `promoteNextWaitlistedStudentTx` checks `user.status === "ACTIVE"` and blocking holds, but does not re-check credit limits, prerequisites, or timetable clashes before registering the promoted student.
4. **Silent email failure in production when unconfigured (`src/lib/email.ts`)**  
   - If `RESEND_API_KEY` or `EMAIL_FROM` is omitted when `NODE_ENV === "production"`, `sendTransactionalEmail` returns silently with no error or warning, causing reset/verification emails to disappear.
5. **Hard-coded demo/default values (must be confirmed with JIT Registrar)**  
   - Default grading scale bands labeled as demo values: `src/app/dashboard/admin/grading-scale/page.tsx`, `src/components/admin/grading-scale-manager.tsx`, `prisma/seed.ts`.
   - Default institutional ID regexes: `^JIT\/STD\/\d{4}\/\d{3,4}$` and `^JIT\/(INS|REG)\/\d{3,4}$` (`src/lib/validations/auth.ts`).
   - Default credit limits (`minCredits: 12`, `maxCredits: 21`) in `prisma/schema.prisma`.
   - Demo seed fallback password `"DemoPass123!"` in `prisma/seed.ts:68` (guarded against `NODE_ENV === "production"` at line 65).
   - Theme preview sample component `src/components/theme-preview.tsx` remains in the repository (unused in navigation).
6. **PDF export silently caps at 500 rows (`src/app/api/reports/export/route.ts:35`)**  
   - Uses `pageSize: 500`. Header prints `Rows: X of Y`, but there is no pagination/CSV option for larger exports.
7. **Unstaged local BOM fix (`prisma/migrations/20261217000000_account_and_organization_tables/migration.sql`)**  
   - Committed file starts with a UTF-8 BOM (`\uFEFF`) before `-- CreateSchema`, which can break some PostgreSQL/migration tools.

---

## 3. Security Review

| Severity | Category | Finding | Source File(s) |
| --- | --- | --- | --- |
| **HIGH** | Availability / Rate Limiting | Rate limiter uses an in-memory `Map` (resets on restart, does not share state across multiple Node instances). | `src/lib/rate-limit.ts` |
| **HIGH** | Availability / DoS | PDF export endpoints (`/api/reports/export`, `/api/reports/grades`) have no rate limiting, allowing repeated CPU/memory-heavy PDF generation. | `src/app/api/reports/export/route.ts`, `src/app/api/reports/grades/route.ts` |
| **MEDIUM** | Business Logic / Integrity | Waitlist promotion does not re-check timetable clashes or credit limits before moving a student to `REGISTERED`. | `src/lib/services/registration-service.ts` |
| **MEDIUM** | Auth / Email Reliability | Missing `RESEND_API_KEY` or `EMAIL_FROM` in production silently drops password reset & verification emails. | `src/lib/email.ts` |
| **MEDIUM** | Account Lifecycle | Self-registered users lack linked `StudentProfile` / `InstructorProfile` / `StaffProfile` rows, causing broken access after sign-up. | `src/actions/auth.ts`, `src/actions/admin-users.ts` |
| **LOW** | Information Disclosure | `signUpAction` reveals `"This institutional ID is already registered."` (minor ID enumeration). | `src/actions/auth.ts:72-76` |
| **LOW** | Input / Config Robustness | `getStudentIdRegex()` and `getStaffIdRegex()` compile environment regex strings without `try/catch` validation. | `src/lib/validations/auth.ts` |
| **LOW** | Secrets Hygiene | `prisma/seed.ts` falls back to `"DemoPass123!"` in non-production environments (blocked in prod at line 65). | `prisma/seed.ts:65-69` |
| **LOW** | Auditability | No rate limit on `confirmRegistrationAction` or `submitAddDropRequestAction`. | `src/actions/registration.ts`, `src/actions/add-drop.ts` |

### Verified Strong Controls
- Passwords hashed with `bcryptjs` (`src/lib/auth.ts`).
- `httpOnly`, `sameSite: "lax"`, and production `secure` cookies configured (`src/lib/auth.ts`).
- Self-service changes to `role`, `status`, and `institutionalId` blocked in `databaseHooks.user.update.before` (`src/lib/auth.ts`).
- Every dashboard page calls `requirePageRole` / `requirePageUser` / `getServerSession`; every Server Action calls `requireRole` / `requireUser`.
- Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, or unsafe raw SQL sinks in `src/`.
- `ActivityLog` metadata recursively redacts password/token/secret/authorization/cookie/credential keys (`src/lib/activity-log.ts`).
- No real `.env` files, private keys, or API keys are committed (verified via `git ls-files` and `git grep`).

---

## 4. Current Test Coverage

- **Total test files:** 2 (`src/lib/services/__tests__/gpa.test.ts`, `src/lib/services/__tests__/registration-rules.test.ts`)
- **Total automated tests:** 9 passing (`npm test` via `tsx --test`)
  - Covered: weighted GPA, repeated-course CGPA replacement, empty GPA, published-only prerequisite check, custom pass mark, missing prerequisites, overlapping/adjacent timetable clashes.
- **Not covered (0 tests):**
  - Authentication, sign-up/login/reset, session deactivation, Better Auth hooks
  - Role & ownership authorization helpers (`src/lib/permissions.ts`)
  - All 14 Server Actions (`src/actions/*`)
  - All 3 API routes (`src/app/api/*`)
  - Registration capacity locking & waitlist promotion
  - Two-level add/drop approval workflow
  - Grade sheet submit/approve/return/publish/change workflow
  - Announcements expiry & feedback rate limits
  - End-to-end browser tests

---

## 5. Database Review (`prisma/schema.prisma` & `prisma/migrations/`)

### Risky Migrations / Files
- `prisma/migrations/20261217000000_account_and_organization_tables/migration.sql` — committed with a leading UTF-8 BOM (`\uFEFF`).
- `prisma/migrations/20261220010000_feedback_statuses/migration.sql` — recreates `FeedbackStatus` enum (safe for existing data via `CASE` mapping, but should be tested against a live copy before production).
- **Unverified live execution:** No PostgreSQL instance or `psql`/`pg_dump`/`pg_restore` tools were available in this workspace, so running all 8 migrations from scratch on an empty DB was **not** verified here.

### Missing Database Constraints (`CHECK` / Partial Unique Indexes)
- `CourseOffering`: missing `CHECK (capacity > 0)`, `CHECK ("enrolledCount" >= 0)`, `CHECK ("enrolledCount" <= capacity)`.
- `ScheduleSlot`: missing `CHECK ("endTime" > "startTime")`.
- `Course`: missing `CHECK (credits > 0)`.
- `CoursePrerequisite`: missing `CHECK ("courseId" <> "prerequisiteId")` (prevents self-prerequisite).
- `GradeBand`: missing `CHECK ("minScore" <= "maxScore")`, `CHECK ("gradePoints" >= 0)`.
- `RegistrationPolicy`: missing `CHECK ("minCredits" <= "maxCredits")`, `CHECK ("registrationCloseAt" > "registrationOpenAt")`, `CHECK ("addDropCloseAt" > "addDropOpenAt")`.
- `CalendarEvent`: missing `CHECK ("endDate" >= "startDate")`.
- `GradingScale`: missing partial unique index guaranteeing at most one `isDefault = true` scale.
- `DepartmentHeadAssignment`: no partial unique index for single active head per department (confirm policy with JIT Registrar before enforcing).

### Missing / Optional Indexes
- Step 11.2 already added 8 key composite indexes (`20261222000000_performance_indexes`).
- Remaining unindexed FK columns (low-to-medium priority for audit/admin queries): `GradeSheet.approvedById`, `GradeChange.approvedById`, `AcademicHold.placedById`, `AcademicHold.liftedById`, `CalendarEvent.createdById`, `Announcement.authorId`, `FeedbackResponse.responderId`.

### Referential Integrity Note
- `AdvisorAssignment` and `DepartmentHeadAssignment` use `onDelete: Cascade` (`prisma/schema.prisma:335-355`), which can silently erase historical assignment records if a profile row is ever deleted.

---

## 6. Top 10 Most Urgent Fixes (Priority Order)

1. **Create the `production` branch** (from `main` at `7ed2dee` or `develop` at `b4c7e47`) and protect it before starting Phase P1.
2. **Fix profile creation on sign-up / activation** (`src/actions/auth.ts`, `src/actions/admin-users.ts`) so every student/instructor/staff user gets the right profile inside a transaction.
3. **Build Step 5.1 admin setup screens** (Departments, Academic Years, Semesters + active semester switcher, Advisor & Department Head assignments).
4. **Build Step 5.2 course catalog & prerequisites** with circular prerequisite cycle detection.
5. **Fix waitlist promotion rule re-checks** (`src/lib/services/registration-service.ts`) to enforce credit limits, prerequisites, and timetable clashes before promoting.
6. **Replace in-memory rate limiter with a shared store** (`src/lib/rate-limit.ts`) and add rate limits to PDF exports (`src/app/api/reports/export/route.ts`, `src/app/api/reports/grades/route.ts`) and registration/add-drop mutations.
7. **Fail loudly or alert when email is unconfigured in production** (`src/lib/email.ts`).
8. **Add PostgreSQL `CHECK` constraints & partial unique index on `GradingScale.isDefault`** via an additive migration (and fix the UTF-8 BOM in the first migration safely).
9. **Expand automated test coverage** for permissions, registration locking, waitlist promotion, add/drop approvals, grade workflow, and auth hooks.
10. **Execute live staging verification**: run all migrations from scratch, seed staging, run a real `pg_dump` / `pg_restore` drill (RTO ≤ 4h), and run the 500-user load test (`scripts/load-test-registration.ts`).

---

## Unverified Items
- Live PostgreSQL migration execution (`prisma migrate deploy`) from an empty DB.
- Live seed idempotency (`prisma/seed.ts`).
- Live 4-role browser walkthrough (login → all dashboards → logout).
- Live 500-concurrent-user registration load test and query latency measurements.
- Live backup and restore drill (`pg_dump`, `pg_restore`, `psql` are not installed locally).
- Official JIT academic policies (grading scale, GPA formula, repeat-course rules, credit limits, single vs. multiple department heads, institutional ID formats).
