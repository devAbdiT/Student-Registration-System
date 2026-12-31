# OWASP ASVS Level 2 Security Checklist (Honest Assessment)

> **Important rule:** Nothing in this checklist is marked **Passed** unless it was directly verified in repository code or automated tests on this branch. Items requiring live staging, production credentials, external penetration testing, or unavailable local CLI tools are marked **Not Tested**. Known gaps are marked **Failed** and tracked in the Fix List below.

## Status Legend

- **Passed** — Verified directly in codebase or passing automated unit/static checks.
- **Failed** — Known gap or incomplete implementation found in codebase; must be fixed before production cutover.
- **Not Tested** — Requires live database/staging/Vercel/Neon environment, browser E2E, load test, or third-party penetration test.

---

## V1: Architecture, Design and Threat Modeling

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 1.1 | Documented architecture & permission model | **Passed** | `docs/architecture.md`, `docs/permission-matrix.md` |
| 1.2 | Threat model / security audit baseline | **Passed** | `docs/production-audit.md` |
| 1.3 | Independent security architecture review / pen test | **Not Tested** | No external penetration test has been performed |

## V2: Authentication

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 2.1 | Strong password policy enforced server-side | **Passed** | Implemented in P1 (`src/lib/validations/` + Better Auth configuration) |
| 2.2 | Login lockout with growing delays | **Passed** | `LoginLockout` model and lockout logic added in P1 |
| 2.3 | Two-factor authentication (TOTP) + recovery codes | **Passed** | Better Auth `twoFactor` plugin configured; `/dashboard/security` UI implemented |
| 2.4 | Live enforcement check for 2FA across all admin/registrar accounts | **Not Tested** | Not executed against a live staging database with real staff accounts |
| 2.5 | University SSO integration (real provider) | **Not Tested** | Only mock adapter exists on `phase/P12-integrations` (not yet merged into `production`) |

## V3: Session Management

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 3.1 | Active session listing & sign-out everywhere | **Passed** | `/dashboard/security` implemented in P1 |
| 3.2 | Revoke sessions on password change | **Passed** | Configured in P1 Better Auth setup |
| 3.3 | Live cookie flags (`HttpOnly`, `Secure`, `SameSite`) verified over HTTPS | **Not Tested** | Must be verified on live Vercel deployment over HTTPS |

## V4: Access Control

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 4.1 | Centralized server-side RBAC + ownership helpers | **Passed** | `requireUser`, `requireRole`, ownership checks enforced across actions/pages |
| 4.2 | Cross-role & IDOR denial tests | **Passed** | Automated tests & `docs/permission-matrix.md` from P1 |
| 4.3 | Full 4-role Playwright browser walkthrough | **Not Tested** | Playwright specs exist from P2, but live browser walkthrough was not run locally |

## V5: Validation, Sanitization and Encoding

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 5.1 | Zod input validation on Server Actions & route handlers | **Passed** | Server-side Zod schemas in `src/lib/validations/` |
| 5.2 | CSV formula-injection protection on export | **Passed** | Added in P4 bulk export utilities |
| 5.3 | Dynamic XSS / DAST scan (e.g., OWASP ZAP) | **Not Tested** | No automated DAST scan executed against running app |

## V6: Stored Cryptography

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 6.1 | Password hashing via `bcryptjs` | **Passed** | Better Auth configured with `bcryptjs` |
| 6.2 | Transcript tamper detection (SHA-256 hash) | **Passed** | Implemented in P5 (`verify/transcript/[serialNumber]`) |
| 6.3 | Encrypted off-site backups tested end-to-end | **Not Tested** | `scripts/backup-encrypted.sh` & `scripts/restore-encrypted.sh` exist, but `pg_dump`/`pg_restore`/`psql` are not installed locally; no live restore drill completed |

## V7: Error Handling and Logging

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 7.1 | Structured logger & safe client error messages | **Passed** | `src/lib/logger.ts` added in P10 |
| 7.2 | Append-only activity log without passwords/tokens | **Passed** | Postgres append-only trigger added in P1; CSV export redacts sensitive fields (P8) |
| 7.3 | Live error tracking / alerting verified in production | **Not Tested** | External monitoring/alerting destination must be configured on Vercel/Neon |

## V8: Data Protection

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 8.1 | Private document storage in durable cloud object storage | **Failed** | `src/lib/storage/private-storage.ts` currently uses local filesystem storage (not persistent across serverless Vercel instances) |
| 8.2 | Legal review of privacy notice & personal data retention | **Not Tested** | Drafts exist in `src/app/legal/*`, pending university legal counsel approval |

## V9: Communications

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 9.1 | HSTS & TLS configuration in headers/proxy | **Passed** | Security headers in Next.js config (P1) and `Caddyfile` (P10) |
| 9.2 | Live TLS certificate / SSL Labs grade on custom domain | **Not Tested** | Domain not yet provisioned on Vercel |

## V10: Malicious Code & Supply Chain

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 10.1 | Automated dependency & secret scanning | **Passed** | `.github/dependabot.yml` (grouped weekly PRs) + CI `npm audit` and secret scan |
| 10.2 | Resolve any open dependency advisories before go-live | **Not Tested** | Re-run `npm audit` on the exact release commit before cutover |

## V11: Business Logic

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 11.1 | Transactional capacity lock & registration idempotency | **Passed** | Implemented in P6.3/P9; unit/integration test coverage in repo |
| 11.2 | Peak-load concurrency test (500+ VUs) against Neon | **Not Tested** | `tests/load/k6-registration-peak.js` exists, but `k6` is not installed locally and no live peak run was executed |

## V12: Files and Resources

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 12.1 | Bulk CSV import row validation & size/error handling | **Passed** | Validated in P4 (5,000-row tests) |
| 12.2 | Malware/antivirus scanning on uploaded documents | **Failed** | No malware scanning service is integrated for student document uploads |

## V13: API and Web Service

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 13.1 | Environment variables validated with Zod at startup | **Passed** | Implemented in P1 |
| 13.2 | Shared PostgreSQL rate limiting (`RateLimitBucket`) | **Passed** | Implemented in P1 for multi-instance safety |
| 13.3 | Public API (`phase/P12-integrations`) key/rate-limit verification | **Not Tested** | `phase/P12-integrations` is not yet merged into `production` |

## V14: Configuration

| ID | Control | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 14.1 | Security headers (CSP, HSTS, X-Frame-Options, Referrer, nosniff) | **Passed** | Configured in Next.js config (P1) |
| 14.2 | CSP violation audit on live Vercel preview | **Not Tested** | Must inspect browser console on live preview deployment |
| 14.3 | Full ESLint clean pass (0 warnings) | **Failed** | 1 pre-existing ESLint warning in `tests/load/k6-registration-peak.js` (anonymous default export) and 2 Turbopack dynamic `fs` trace warnings in `src/lib/storage/private-storage.ts` |

---

## Prioritized Fix List

| Priority | Item | Action Required |
| --- | --- | --- |
| **High** | ASVS 8.1 — Serverless file storage | Replace local disk storage in `src/lib/storage/private-storage.ts` with private object storage (e.g., S3, R2, or Vercel Blob private store) before deploying document uploads on Vercel. |
| **High** | ASVS 6.3 — Backup & restore drill | Run one real encrypted backup and restore drill against a Neon branch or staging Postgres instance; confirm recovery time <= 4 hours. |
| **High** | ASVS 11.2 — Peak load test | Install `k6` in CI or a test runner and execute `tests/load/k6-registration-peak.js` against staging to record real p95 and DB load in `docs/performance.md`. |
| **Medium** | ASVS 12.2 — File upload scanning | Add malware scanning or restrict uploads to strict MIME/magic-byte checks with size caps prior to campus-wide rollout. |
| **Medium** | ASVS 4.3 / 5.3 / 14.2 — Live browser & DAST checks | Run Playwright E2E suite, OWASP ZAP baseline scan, and CSP check against the Vercel staging preview. |
| **Low** | ASVS 14.3 — Static warnings cleanup | Fix the anonymous default export warning in `tests/load/k6-registration-peak.js` and replace dynamic `fs` usage when migrating `private-storage.ts`. |
