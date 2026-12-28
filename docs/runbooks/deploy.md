# Runbook: Deploy (Vercel + Neon)

1. Confirm all CI checks passed on the `phase/*` → `production` PR (`coverage`, `integration`, `lint`, `type-check`, `build`, `secret-scan`).
2. Take a fresh encrypted backup of production (or create a Neon restore point).
3. Run `.github/workflows/deploy.yml` with `environment: production` (requires manual reviewer approval on GitHub Environment `production`).
4. Pipeline runs `npx prisma migrate deploy` using `DIRECT_DATABASE_URL`, then deploys to Vercel.
5. Smoke test:
   - `GET /api/health` → `200`
   - `GET /api/health/ready` → `200` (`database: "up"`)
   - Sign in as Admin (with 2FA), Registrar, Instructor, Student.
   - Check `/api/catalog/public`, `/api/reports/export`, `/dashboard/admin/logs`.
6. Monitor Vercel Logs and Neon Console for 15 minutes after release.
