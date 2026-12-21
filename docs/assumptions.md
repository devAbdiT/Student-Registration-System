# Project Assumptions

## Institutional & Academic Rules
- **Timezone:** All registration, add/drop, announcement expiry, and report generation timestamps are evaluated and displayed in Ethiopian time (`Africa/Addis_Ababa`, UTC+3).
- **Grading scale:** Default grading scale bands seeded in development are **demo values** and must be confirmed/updated by the registrar before production use.
- **Repeated courses:** Latest published attempt replaces earlier attempts in cumulative GPA (see [gpa-policy.md](gpa-policy.md)).
- **Pending registrations & seats:** Behavior for advisor approval on/off and pending seat holding is documented in [registration-policy.md](registration-policy.md).
- **Single active semester:** Only one `Semester` can have `isActive = true` at a time (enforced via PostgreSQL partial unique index).
- **No invented branding:** No university logo image or fabricated statistics are included in the UI.

## Security & Authentication
- **Role self-registration:** Users can register as `STUDENT`, `INSTRUCTOR`, or `REGISTRAR`. `ADMIN` self-registration is blocked. Staff accounts start as `PENDING` until activated by an `ADMIN`.
- **Self-service profile changes:** Better Auth user update hooks block users from modifying `role`, `status`, or `institutionalId`.
- **Rate limiting:** The built-in limiter in `src/lib/rate-limit.ts` is in-memory (`Map`) and assumes a **single** Node.js instance. Multi-instance production deployments should replace it with a shared store (e.g. Redis or PostgreSQL).
- **Email delivery:** When `RESEND_API_KEY` and `EMAIL_FROM` are unset in development, verification and password-reset links print to the server terminal.

## Operational & Environment
- **Local environment limitations:** Live PostgreSQL credentials and PostgreSQL client tools (`pg_dump`, `pg_restore`, `psql`) were not available in this development workspace; backup/restore drills and 500-user load tests must be executed against a live staging environment prior to go-live.
