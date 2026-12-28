# Environments Separation (Vercel + Neon PostgreSQL)

| Environment | Hosting | Database | Secrets | Self Sign-Up | Seed Data |
| --- | --- | --- | --- | --- | --- |
| **Development** | Local (`npm run dev`) | Local Docker Postgres or Neon dev branch | `.env` (gitignored) | `ALLOW_SELF_SIGNUP=true` | Allowed (`npm run db:seed`) |
| **Staging** | Vercel Preview Deployments | Dedicated Neon staging branch | Vercel Preview env vars | Configurable | Fictional test data only |
| **Production** | Vercel Production (`production` branch) | Dedicated Neon production project | Vercel Production env vars + GitHub `production` Environment | `ALLOW_SELF_SIGNUP=false` (recommended) | **NEVER run demo seed** |

## Important Neon Rule
- **App runtime (`DATABASE_URL`):** use Neon's **pooled** (`-pooler`) URL for Vercel serverless concurrency.
- **Migrations (`DIRECT_DATABASE_URL`):** use Neon's **direct** (unpooled) URL so `prisma migrate deploy` never hangs on advisory locks.
- **Never** share `BETTER_AUTH_SECRET`, `BACKUP_ENCRYPTION_KEY`, or `DATABASE_URL` across environments.

## Monitoring & Alerts (Vercel + External)
- **Liveness:** `GET /api/health` (returns `200 OK`)
- **Readiness:** `GET /api/health/ready` (runs `SELECT 1`; returns `503` if Postgres is down)
- **Uptime checks:** Point UptimeRobot / Better Stack at `/api/health/ready` every 1–5 minutes with email/SMS/Telegram alerts.
- **Logs & Error tracking:** Structured JSON logs via `src/lib/logger.ts` (automatically redacts secrets) appear in Vercel Logs; add Sentry (`@sentry/nextjs`) if desired for stack-trace alerting.
- **DB Metrics:** Monitor active connections, CPU, and storage in the Neon Console.
