# Runbook: Roll Back

1. **Application rollback (Vercel — < 2 minutes):**
   - Open Vercel Dashboard → **Deployments** → pick the previous healthy deployment → **Promote to Production** (or **Instant Rollback**).
2. **Verify health:**
   - Check `GET /api/health` and `GET /api/health/ready` return `200`.
3. **Database rollback (only if a migration broke prod):**
   - Never run `prisma migrate reset` in production.
   - Prefer an **additive forward fix** migration when possible.
   - For destructive recovery, follow [restore.md](restore.md) using the pre-deployment encrypted backup or Neon Point-in-Time Restore.
4. Record the incident timeline and root cause in the team log.
