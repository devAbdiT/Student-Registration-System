# Project Setup Guide

Follow this guide to set up the **JIT Student Registration System** locally from scratch.

## 1. Prerequisites

- **Node.js** 20+ (22 LTS or 24 recommended) and **npm**
- **Git**
- **PostgreSQL** 16+ (local installation, Docker, or a hosted PostgreSQL provider)

## 2. Install or Host PostgreSQL

Choose one of the following options:

### Option A: Local PostgreSQL (Windows / macOS / Linux)
1. **Windows**: Download and run the installer from [postgresql.org/download/windows](https://www.postgresql.org/download/windows/). Remember the `postgres` superuser password you set during installation (default port `5432`).
2. **macOS (Homebrew)**:
   ```bash
   brew install postgresql@16
   brew services start postgresql@16
   ```
3. **Ubuntu / Debian**:
   ```bash
   sudo apt update && sudo apt install -y postgresql postgresql-contrib
   sudo systemctl enable --now postgresql
   ```
4. Create the project database (`jit_srs`):
   ```bash
   psql -U postgres -c "CREATE DATABASE jit_srs;"
   ```

### Option B: Docker
Run a local PostgreSQL container in one command:
```bash
docker run --name jit-srs-pg \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=jit_srs \
  -p 5432:5432 \
  -d postgres:16
```

### Option C: Hosted PostgreSQL
Create a free PostgreSQL database on **Neon**, **Supabase**, or **Prisma Postgres** (`npx create-db`), then copy its connection string for step 4.

## 3. Clone and Install Dependencies

```bash
git clone <repository-url>
cd JIT
git checkout develop
npm install
```

`npm install` automatically runs `postinstall` (`prisma generate`) to generate the Prisma client.

## 4. Configure Environment Variables

Copy `.env.example` to `.env` (`.env` is gitignored and must never be committed):

```bash
# macOS / Linux / Git Bash
cp .env.example .env

# PowerShell
Copy-Item .env.example .env
```

Update `.env` with your local or hosted values:

| Variable | Description | Example |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/jit_srs?schema=public` |
| `BETTER_AUTH_SECRET` | Random 32+ character secret for sessions | Generate with `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Base URL for Better Auth | `http://localhost:3000` |
| `NEXT_PUBLIC_APP_URL` | Public app URL | `http://localhost:3000` |

## 5. Verify Database Connection and Run Checks

```bash
# Generate Prisma client (if schema changed)
npm run db:generate

# Verify PostgreSQL connectivity
npm run db:check

# Apply database migrations
npm run db:migrate

# Seed fictional development data (safe to run multiple times; blocked in production)
npm run db:seed

# Or reset, migrate, and seed in one command (development only)
npm run db:reset

# Run code quality checks
npm run lint
npm run type-check
npm run build
```

## 6. Start the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Troubleshooting

- **`Missing required environment variable "DATABASE_URL"`**: Ensure `.env` exists in the project root and `DATABASE_URL` is non-empty.
- **`ECONNREFUSED 127.0.0.1:5432`**: PostgreSQL is not running. Start the PostgreSQL service or Docker container and retry `npm run db:check`.
- **`database "jit_srs" does not exist`**: Run `psql -U postgres -c "CREATE DATABASE jit_srs;"`.
- **Prisma client type errors after pulling**: Run `npm run db:generate`.
