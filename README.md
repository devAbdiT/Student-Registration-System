# JIT Student Registration System

A full-stack university student registration system built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui**, **Better Auth**, and **Prisma 7 (PostgreSQL)**.

## Roles
- **Student:** Browse available courses, validate eligibility rules, register/waitlist, view history, submit add/drop requests, view published grades/GPA, download grade report PDF, submit feedback.
- **Instructor (incl. Advisor & Dept. Head):** View assigned offerings and schedules, enter/submit draft grades, review advisee add/drop requests, approve/return grade sheets and grade change requests.
- **Registrar:** Manage announcements, academic holds, feedback responses, view all registrations, publish approved grade sheets, run/export institutional reports as PDF.
- **Admin:** Manage users/roles/activations, student & instructor records, offerings/schedules/capacities, academic calendar & registration policies, grading scale, and read-only activity logs.

## Quick Start

See [docs/setup-guide.md](docs/setup-guide.md) for full PostgreSQL installation, environment setup, and troubleshooting instructions.

```bash
cp .env.example .env
npm install
npm run db:check
npm run db:reset   # development only — applies migrations & seeds demo data
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Documentation
- [Setup Guide](docs/setup-guide.md)
- [Architecture Overview](docs/architecture.md)
- [Database Design](docs/database-design.md)
- [Development Workflow](docs/development-workflow.md)
- [Registration Policy](docs/registration-policy.md)
- [GPA Policy](docs/gpa-policy.md)
- [Backup & Restore Procedure](docs/backup-and-restore.md)
- [Deployment Guide](docs/deployment-guide.md)
- [Project Assumptions](docs/assumptions.md)

## Scripts
- `npm run dev` — Start the development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint
- `npm run type-check` — Run TypeScript type checking (`tsc --noEmit`)
- `npm test` — Run automated unit tests (`node --test` via `tsx`)
- `npm run db:generate` — Generate the Prisma client
- `npm run db:migrate` — Run Prisma migrations in development
- `npm run db:migrate:deploy` — Apply committed migrations in production
- `npm run db:push` — Push schema changes without creating a migration
- `npm run db:studio` — Open Prisma Studio
- `npm run db:check` — Verify PostgreSQL connectivity
- `npm run db:seed` — Seed fictional development data (non-production only)
- `npm run db:reset` — Reset database, apply all migrations, and run seed (dev only)
- `npx tsx scripts/load-test-registration.ts` — Configurable load test runner (default: 500 concurrent requests)
- `scripts/backup-db.sh` / `scripts/backup-db.ps1` — Daily PostgreSQL backup scripts with SHA-256 checksum and retention pruning
