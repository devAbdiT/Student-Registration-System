# Testing Guide

## Plain-Language Overview (Everyday Example)
Testing the system is like inspecting a new building before students move in:
- **Unit tests (Vitest):** checking each brick and calculator on a workbench (no database needed — runs in ~1 second).
- **Integration tests (Vitest + PostgreSQL in Docker):** turning on the plumbing with 10 people pulling the handle at once to verify only **one** person gets the last seat.
- **End-to-end tests (Playwright):** walking through the front door as a Student, Instructor, Registrar, and Admin in a real browser.

## Commands

### 1. Unit Tests & Coverage
```bash
npm test                 # runs all unit tests with Vitest
npm run test:coverage    # enforces >=80% lines/funcs/stmts, >=75% branches on src/lib/services/*-core.ts
```

### 2. Integration Tests (Real Test PostgreSQL in Docker)
```bash
docker compose -f docker-compose.test.yml up -d
TEST_DATABASE_URL="postgresql://postgres:postgres_test_password@localhost:5433/jit_srs_test" npm run test:db:reset
TEST_DATABASE_URL="postgresql://postgres:postgres_test_password@localhost:5433/jit_srs_test" npm run test:integration
docker compose -f docker-compose.test.yml down
```
> **Safety guard:** `npm run test:db:reset` refuses to run unless the URL clearly points to `jit_srs_test` or `localhost:5433`.

### 3. End-to-End Tests (Playwright)
```bash
npx playwright install chromium
E2E_BASE_URL="http://127.0.0.1:3000" E2E_RUN_AUTHENTICATED=1 npm run test:e2e
```
*(Without `E2E_RUN_AUTHENTICATED=1`, only the public homepage and unauthenticated redirect tests run.)*
