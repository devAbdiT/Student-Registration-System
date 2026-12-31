# Data Migration, Cutover, and Support Process

> **Plain-language overview:** Cutover is like moving a library into a new building over a weekend—we freeze edits to the old shelves, copy every card accurately, verify the counts match, open the doors, and keep a staffed desk ready in case someone cannot find a book.

## 1. Data Migration & Cutover Timeline

| Window | Step | Owner | Verification |
| --- | --- | --- | --- |
| **T - 14 days** | Provision production Vercel project & Neon PostgreSQL (separate direct + pooled URLs) | IT Lead | `/api/health/ready` returns `200` |
| **T - 10 days** | Run `npx prisma migrate deploy` using `DIRECT_DATABASE_URL` | IT Lead | All migrations applied cleanly; zero `P3009`/`P3018` errors |
| **T - 7 days** | Import pilot departments, programs, curricula, grading scales, courses, offerings | Registrar + IT | Preview validation shows 0 errors; row counts match source spreadsheets |
| **T - 5 days** | Import student & instructor accounts; send invitation/activation links | Registrar | Test login with 1 student, 1 instructor, 1 registrar account |
| **T - 3 days** | Full dry-run encrypted backup and restore drill to a fresh Neon branch | IT Lead | Restore completes in <= 4 hours and passes row-count verification |
| **T - 1 day** | Freeze legacy registration spreadsheet edits; run final delta import | Registrar | Sign-off in `docs/go-no-go-checklist.md` |
| **T - 0 (Go-Live)** | Toggle maintenance banner off; open staggered registration windows | IT Lead + Registrar | Monitor `/api/health/ready`, Vercel logs, and Neon CPU/connections |
| **T + 1 to T + 14 days** | Hypercare: daily stand-up, live feedback triage, backup verification | Pilot Team | Daily incident summary logged |

## 2. Rollback Triggers

Trigger rollback (`docs/runbooks/rollback.md`) or pause registration using the maintenance banner if any of the following occur:

- Unrecoverable data corruption, duplicate enrollments, or over-capacity registrations.
- Sustained error rate > 5% or `/api/health/ready` failing for > 15 minutes during active registration.
- Confirmed security vulnerability exposing another student's private data.

## 3. Support Escalation Process

| Tier | Who | Handles | Target Response |
| --- | --- | --- | --- |
| **L1 — Help Desk** | Registrar front desk & student IT assistants | Login/password reset, 2FA guidance, hold explanations, how-to questions | <= 2 business hours |
| **L2 — System Admin** | JIT IT Systems Engineer | Account imports, permission mismatches, background job retries, minor config | <= 1 business day |
| **L3 — Engineering / Vendor** | Development Lead, Vercel/Neon support | Code defects, database locking, schema issues, security incidents | <= 4 hours (critical) |

### Intake Channels

- **Standard issues:** In-app feedback at `/dashboard/feedback`.
- **Critical outages:** Follow `docs/runbooks/incident-response.md` and notify the IT Lead and Registrar immediately.
- **Data protection / privacy requests:** Routed to the Registrar & Legal Advisor using the personal data request workflow.
