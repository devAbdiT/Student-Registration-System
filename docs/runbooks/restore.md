# Runbook: Encrypted Database Restore (RTO ≤ 4 Hours)

1. Put the system in maintenance mode (`maintenance_banner` setting or pause traffic).
2. Download the latest verified `jit_srs_<ts>.dump.enc` and `.sha256` from off-site storage.
3. Restore into a **clean** PostgreSQL target database first (never overwrite live prod prematurely):
   ```bash
   RESTORE_DATABASE_URL="postgresql://..." \
   BACKUP_ENCRYPTION_KEY="..." \
   ./scripts/restore-encrypted.sh ./backups/jit_srs_<ts>.dump.enc
   ```
   The script checks SHA-256, decrypts with AES-256-CBC, runs `pg_restore`, applies `prisma migrate deploy`, and prints elapsed seconds vs. the **14,400 s (4-hour)** target.
4. Run `npm run db:check` and compare row counts across `User`, `CourseOffering`, `Registration`, `Grade`, `ActivityLog`.
5. Update Vercel `DATABASE_URL` / `DIRECT_DATABASE_URL` if cutting over to the restored database, redeploy, and run smoke checks.

## Honest Verification Status
`pg_dump`, `pg_restore`, `psql`, and `openssl` backup restore drills were **not** executed in this local Windows workspace (`pg_dump`/`pg_restore`/`psql` are not installed locally). Execute and time one full restore drill on a staging Neon/Postgres database before go-live.
