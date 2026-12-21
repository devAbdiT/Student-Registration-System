# Backup and Restore Procedure

## Objectives
- **Recovery Time Objective (RTO):** **≤ 4 hours** (full restore + smoke verification)
- **Recovery Point Objective (RPO):** **≤ 24 hours** (daily automated logical dump)
- **Retention:** 14 days local/hot storage (extend with encrypted off-site object storage in production)

## Automated Daily Backup
Run the provided scripts via cron (Linux) or Task Scheduler (Windows):

- **Linux / Docker:**
  ```bash
  # Example crontab entry (02:00 EAT / 23:00 UTC daily)
  0 23 * * * DATABASE_URL="$DATABASE_URL" /path/to/repo/scripts/backup-db.sh /var/backups/jit-srs 14 >> /var/log/jit-backup.log 2>&1
  ```
- **Windows PowerShell:**
  ```powershell
  $env:DATABASE_URL = "postgresql://user:pass@host:5432/jit_srs"
  .\scripts\backup-db.ps1 -BackupDir "C:\backups\jit-srs" -RetentionDays 14
  ```

Each run writes:
1. `jit_srs_YYYYMMDD_HHMMSS.dump` (PostgreSQL custom format, `--no-owner --no-privileges`)
2. `jit_srs_YYYYMMDD_HHMMSS.dump.sha256` (integrity checksum)

> **Security:** Store backups encrypted at rest outside the web server and restrict read permissions to operations staff. Never commit `.dump` files or `DATABASE_URL` to Git.

## Restore Procedure (Target: ≤ 4 Hours)

| Phase | Target Time | Actions |
| --- | --- | --- |
| 1. Assess & freeze writes | 0:00 – 0:15 | Put app in maintenance mode / stop app server instances. Identify latest valid `.dump` and `.sha256`. |
| 2. Verify checksum | 0:15 – 0:25 | `sha256sum -c jit_srs_<ts>.dump.sha256` (or `Get-FileHash` on Windows). |
| 3. Provision clean DB | 0:25 – 0:45 | Create empty target database (`createdb jit_srs_restore`) so live data is never overwritten prematurely. |
| 4. Restore dump | 0:45 – 1:45 | Run `pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$RESTORE_DATABASE_URL" jit_srs_<ts>.dump`. |
| 5. Apply pending migrations | 1:45 – 2:00 | Run `npx prisma migrate deploy` to ensure schema matches the deployed release. |
| 6. Verify integrity | 2:00 – 2:45 | Run `npm run db:check`, verify row counts across `User`, `CourseOffering`, `Registration`, `Grade`, and `ActivityLog`. |
| 7. Cutover & smoke test | 2:45 – 3:30 | Update `DATABASE_URL`, restart app, test login for all 4 roles, course listing, and grade report PDF export. |
| 8. Post-incident log | 3:30 – 4:00 | Record root cause, data loss window, and actual restore duration. |

## Verification Status (Honest Note)
`pg_dump`, `pg_restore`, and `psql` are **not installed** in the local build environment, and `.env` uses placeholder database credentials. Therefore, a live backup/restore drill was **not executed here** and must be completed once on the staging/production PostgreSQL host before go-live.
