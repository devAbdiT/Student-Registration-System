# Registrar Staff User Manual

> **Screenshots:** Insert staging screenshots under `docs/manuals/images/` before training.

## Required First Step: Enable 2FA
Two-factor authentication (authenticator app) is **mandatory** for Registrar accounts. Visit **Security** (`/dashboard/security`) immediately after signing in to configure TOTP and store your recovery codes securely.

## Core Daily Tasks
- **Registrations** (`/dashboard/registrar/registrations`): search and filter by semester, department, course, and status.
- **Academic Holds** (`/dashboard/registrar/holds`): place blocking or advisory holds and release them when cleared (every change is logged and notifies the student).
- **Grade Publishing** (`/dashboard/instructor/grade-sheets`): publish `APPROVED` grade sheets so students can view grades.
- **Calendar & Policy** (`/dashboard/admin/calendar`): manage Ethiopian-time (`Africa/Addis_Ababa`) registration and add/drop windows, credit limits, and advisor approval toggle.
- **Announcements** (`/dashboard/registrar/announcements`): create drafts, preview, publish, expire, and archive notices.
- **Feedback Inbox** (`/dashboard/registrar/feedback`): filter, reply (all replies preserved), and update statuses.
- **Reports** (`/dashboard/registrar/reports`): run filtered reports and export **PDF** or **CSV** (Excel-safe).
- **Bulk Import** (`/dashboard/admin/imports`): upload CSV → validate → preview row errors → confirm in safe chunks.
- **Rooms & Exams** (`/dashboard/admin/rooms-exams`): manage buildings, rooms, and exam schedules with clash warnings.
