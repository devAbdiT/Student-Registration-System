# Go / No-Go Launch Checklist

> **Honest Sign-Off Rule:** Every item reflects the **actual verified state** as of Phase P13. Any item marked **Pending** or **Blocked** must be resolved (or formally waived with written risk acceptance) before production cutover.

## Status Legend

- **Ready** — Completed and verified in this repository.
- **Pending** — Documented/prepared, awaiting live staging run, external review, or human approval.
- **Blocked** — Must be fixed before launching that capability to real students.

## Checklist

| # | Area | Criterion | Status | Evidence / Blocker |
| --- | --- | --- | --- | --- |
| 1 | Code Quality | Unit tests, coverage thresholds, lint, type-check, and production build pass | **Ready** | Verified at end of each phase branch (final P13 run below) |
| 2 | Database | Additive migrations & rollback notes documented | **Ready** | `prisma/migrations/` + phase notes (UTF-8 BOM fixed in P2.6) |
| 3 | Backups | Daily encrypted backup & restore drill timed <= 4 hours | **Pending** | Scripts exist (`scripts/*-encrypted.sh`); `pg_dump`/`pg_restore`/`psql` not installed locally — run drill on staging/Neon |
| 4 | Hosting | Vercel + Neon environments configured with separate secrets & direct migration URL | **Pending** | `docs/environments.md` & `vercel.json` ready; live env vars not verified here |
| 5 | File Storage | Private document uploads use durable cloud storage (not local disk) | **Blocked** | `src/lib/storage/private-storage.ts` still writes to local disk (see ASVS 8.1) |
| 6 | Security | Password policy, lockout, 2FA, session revocation, append-only logs, CSP/HSTS | **Ready** | Implemented and tested in P1 |
| 7 | Security | Independent penetration test / live OWASP ZAP scan & CSP audit | **Pending** | Not executed yet (see `docs/owasp-asvs-l2-checklist.md`) |
| 8 | Performance | Live `k6` peak registration test (500+ VUs) against staging | **Pending** | Script ready (`tests/load/k6-registration-peak.js`); `k6` not installed locally |
| 9 | Academic Policy | JIT Registrar confirms grading scale, GPA, standing, credit limits, retake rules | **Pending** | Assumptions tracked in `docs/assumptions.md` |
| 10 | Translations | Amharic (`am`) & Afaan Oromo (`om`) reviewed by native speakers | **Pending** | Starter JSON files exist in `src/lib/i18n/messages/`; need human review |
| 11 | Legal | Privacy Policy, Terms of Use, Acceptable Use approved by legal counsel | **Pending** | Drafts exist in `src/app/legal/*` |
| 12 | Documentation | Role manuals & admin training notes delivered | **Ready** | `docs/manuals/*` (screenshots to be captured from live staging) |
| 13 | Integrations | Phase P12 (`phase/P12-integrations`) merged & approved by university | **Pending** | Branch exists locally; not yet merged into `production` |
| 14 | Pilot & Support | Pilot department selected, L1/L2/L3 contacts named, feedback channel active | **Pending** | Plan ready in `docs/pilot-plan.md` & `docs/cutover-and-support.md` |

## Formal Sign-Off

> Do **not** launch campus-wide until all sign-offs are dated and signed.

| Role | Name | Decision (`GO` / `NO-GO`) | Signature | Date |
| --- | --- | --- | --- | --- |
| **Registrar Representative** | ______________________ | ____________ | ____________ | __________ |
| **Pilot Department Head** | ______________________ | ____________ | ____________ | __________ |
| **IT / Infrastructure Lead** | ______________________ | ____________ | ____________ | __________ |
| **Security Reviewer** | ______________________ | ____________ | ____________ | __________ |
| **Legal Counsel** | ______________________ | ____________ | ____________ | __________ |
