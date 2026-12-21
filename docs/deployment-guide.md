# Deployment Guide

## Prerequisites
- **Node.js:** 20 LTS or newer
- **PostgreSQL:** 15 or newer (managed or self-hosted, with automated backups enabled)
- **Reverse Proxy / TLS:** HTTPS required in production (`useSecureCookies` is enabled when `NODE_ENV=production`)

## Required Environment Variables
See `.env.example` for the full template. Never commit real values.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Yes | Random 32+ character signing secret |
| `BETTER_AUTH_URL` | Yes | Public origin URL (e.g. `https://srs.jit.edu.et`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Public app URL used in reset/verification links |
| `RESEND_API_KEY` | Optional | Enables transactional email verification and password reset emails |
| `EMAIL_FROM` | Optional | Sender address when `RESEND_API_KEY` is configured |
| `NEXT_PUBLIC_STUDENT_ID_REGEX` | Optional | Custom student institutional ID regex |
| `NEXT_PUBLIC_STAFF_ID_REGEX` | Optional | Custom staff institutional ID regex |

## Production Build & Release Steps
1. **Install dependencies (clean lockfile):**
   ```bash
   npm ci
   ```
2. **Generate Prisma client:**
   ```bash
   npm run db:generate
   ```
3. **Run quality checks:**
   ```bash
   npm test
   npm run lint
   npm run type-check
   ```
4. **Apply database migrations (never use `db:push` or `db:reset` in production):**
   ```bash
   npm run db:migrate:deploy
   ```
5. **Verify database connectivity:**
   ```bash
   npm run db:check
   ```
6. **Build the application:**
   ```bash
   npm run build
   ```
7. **Start the server:**
   ```bash
   npm run start
   ```

> **Note:** Do **not** run `npm run db:seed` in production. The seed script creates fictional demo accounts for local/staging testing only.

## Post-Deployment Smoke Checklist
- Confirm homepage `/` loads over HTTPS with active announcements only.
- Sign in as `ADMIN`, `REGISTRAR`, `INSTRUCTOR`, and `STUDENT` and verify role-specific menus.
- Verify `/api/reports/export` returns `401` when logged out and `403` for `STUDENT` / `INSTRUCTOR`.
- Verify `/api/reports/grades` returns a PDF for `STUDENT` and `403` for non-students.
- Verify daily backups are scheduled (see [backup-and-restore.md](backup-and-restore.md)).

## Rollback Strategy
1. Roll back the application artifact/container to the previous release tag.
2. Restore the database from the pre-deployment backup **only** if a destructive migration occurred (see [backup-and-restore.md](backup-and-restore.md)).
3. Re-run the smoke checklist.
