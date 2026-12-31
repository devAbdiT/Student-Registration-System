# Administrator Manual & Short Training Notes

> **Screenshots:** Insert staging screenshots under `docs/manuals/images/` before training.

## 1. Mandatory 2FA & Account Safety
- Enable authenticator-app 2FA on **Security** (`/dashboard/security`) on day one and save recovery codes offline.
- Never share admin credentials. The system blocks deactivating or demoting the **last active administrator**.

## 2. Core Admin Tasks
- **Users & Activations** (`/dashboard/admin`): approve pending staff accounts, deactivate departed accounts (immediately revokes sessions), and change roles.
- **Records** (`/dashboard/admin/records`): update student and instructor profiles.
- **Offerings & Schedules** (`/dashboard/admin/offerings`): create sections, set capacities (cannot drop below registered count), add schedule slots, and assign instructors.
- **Grading Scale & Standing** (`/dashboard/admin/grading-scale`, `/dashboard/admin/academic-standing`): replace placeholder/demo values with official Senate-approved policies.
- **System Settings & Rollover** (`/dashboard/admin/settings`): set the maintenance banner, always run a **dry-run preview** before executing semester rollover, and export redacted audit logs as CSV.
- **Activity Logs** (`/dashboard/admin/logs`): read-only, append-only audit trail (database triggers reject `UPDATE`/`DELETE`).

## 3. 30-Minute Admin Training Outline
1. (5 min) Login, 2FA setup, recovery codes, active sessions.
2. (10 min) Approving staff, managing offerings, reviewing clash warnings.
3. (10 min) Dry-run semester rollover, placing/releasing holds, bulk CSV import preview.
4. (5 min) Incident basics: maintenance banner, Vercel Instant Rollback, and contacting DB ops.
