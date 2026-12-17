# JIT Student Registration System

Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, and Prisma (PostgreSQL) application for the JIT Student Registration System.

## Quick Start

See [docs/setup-guide.md](docs/setup-guide.md) for full PostgreSQL installation, environment setup, and troubleshooting instructions.

```bash
cp .env.example .env
npm install
npm run db:check
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

- `npm run dev` — Start the development server
- `npm run build` — Build for production
- `npm run lint` — Run ESLint
- `npm run type-check` — Run TypeScript type checking (`tsc --noEmit`)
- `npm run db:generate` — Generate the Prisma client
- `npm run db:migrate` — Run Prisma migrations in development
- `npm run db:push` — Push schema changes without creating a migration
- `npm run db:studio` — Open Prisma Studio
- `npm run db:check` — Verify PostgreSQL connectivity
- `npm run db:seed` — Seed fictional development data (idempotent, non-production only)
- `npm run db:reset` — Reset database, apply all migrations, and run seed in one command
