# Performance & Scale Report (Phase P9)

## Peak Scenario Definition
- **Target peak:** **500 concurrent students** (scaling toward 1,000) arriving within the first 5 minutes of a registration window opening.
- **Traffic mix:** browsing available course catalog → signing in → submitting registration (with seat contention on popular sections).
- **SLOs:** `p(95) < 800 ms`, error rate `< 1%`, zero duplicate enrollments, zero overbooking beyond `CourseOffering.capacity`.

## Optimizations Implemented
1. **Connection pooling (`src/lib/prisma.ts`):** configurable `PG_POOL_MAX` (default `10`), `idleTimeoutMillis: 30_000`, `connectionTimeoutMillis: 10_000`. Use Neon's `-pooler` endpoint for app runtime and direct URL for `prisma migrate deploy`.
2. **Composite indexes (`prisma/migrations/20261222000000_performance_indexes`):** covers `CourseOffering(semesterId, isOpen)`, `Registration(offeringId, status)`, `Registration(semesterId, status)`, `Registration(studentId, semesterId, status)`, `AddDropRequest(studentId, offeringId, status)`, `AcademicHold(studentId, isActive, isBlocking)`, `Notification(userId, isRead, createdAt)`, `ActivityLog(action, createdAt)`.
3. **Pagination:** applied on student history, registrar registrations, reports, admin logs, and public catalog (`/api/catalog/public`).
4. **Safe caching:** only public, non-personal data (`/api/catalog/public`) sends `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`. All private user endpoints enforce `private, no-store` via `getCacheControlForScope("USER_PRIVATE")`.
5. **Load smoothing:** staggered registration waves (`checkStaggeredRegistrationWindow`) by year level/department and deterministic order-independent idempotency keys (`buildRegistrationIdempotencyKey`).
6. **Seat-lock concurrency:** `SELECT ... FROM "CourseOffering" WHERE id = ... FOR UPDATE` inside `prisma.$transaction` prevents overbooking.

## EXPLAIN Review Checklist (Run on Staging PostgreSQL)
```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*) FROM "Registration"
WHERE "offeringId" = '<id>' AND "status" = 'REGISTERED';

EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM "AcademicHold"
WHERE "studentId" = '<id>' AND "isActive" = true AND "isBlocking" = true;
```
Confirm `Index Only Scan` / `Index Scan` (not `Seq Scan` on large tables).

## Measured Results (Real Numbers Only)
| Metric | Value | Source |
| --- | --- | --- |
| 5,000-row CSV parse/validate/chunk | **486 ms** (Phase P8 run) | Vitest (`import-export-core.test.ts`) |
| Full unit test suite (13 files, 82 tests) | See Phase P9 test output | Vitest |
| k6 500-VU registration peak `p(95)` / error rate / DB load | **Not measured locally** | `k6` is not installed locally |

## What Was Not Tested Locally
- **`k6` 500-VU load test** (`tests/load/k6-registration-peak.js`) — `k6` CLI is **not installed** in this Windows environment. Install `k6` and run against a dedicated staging server with a seeded PostgreSQL database before go-live to fill in real before/after `p(95)` latency, error rate, and DB CPU/connection counts.
- **`EXPLAIN (ANALYZE, BUFFERS)`** against a large seeded Neon/Postgres staging dataset was not run here.
