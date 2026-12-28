# Runbook: Incident Response

1. **Detect & triage (0–10 min):**
   - Check `/api/health/ready`, Vercel Logs (structured JSON), and Neon Console status.
   - Severity levels: **SEV-1** (outage / registration down / security breach), **SEV-2** (degraded feature), **SEV-3** (minor bug).
2. **Contain:**
   - For traffic spikes or instability: set `maintenance_banner` in `/dashboard/admin/settings`.
   - For suspected credential leak: rotate `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, and `DATABASE_URL`; ask admins to revoke sessions (`/dashboard/security` → **Sign Out Everywhere**).
3. **Recover:**
   - Roll back via [rollback.md](rollback.md) or restore DB via [restore.md](restore.md).
4. **Communicate & post-mortem:**
   - Post an announcement for affected students/staff.
   - Write a short blameless post-mortem within 48 hours covering cause, impact, and prevention.
