# Background Jobs & Notifications Architecture

## Queue Choice: PostgreSQL vs. Redis (BullMQ)

| Criteria | PostgreSQL Queue (`BackgroundJob`) | Redis / BullMQ |
| --- | --- | --- |
| Moving parts | **Low** — uses existing Neon/Postgres DB | Higher — requires running & securing Redis |
| Transactional safety | **Exact** — enqueue inside the same DB transaction as grade/registration writes | Risk of dual-write loss without an outbox |
| Idempotency | Unique `idempotencyKey` constraint | Manual key management |
| Throughput | Hundreds of jobs/sec (`FOR UPDATE SKIP LOCKED`) | Tens of thousands of jobs/sec |
| Operational cost | $0 extra | Extra managed Redis instance |

### Recommendation
**Use the PostgreSQL-backed queue (`BackgroundJob`)** for JIT SRS. It has far fewer moving parts, guarantees no lost notifications during DB rollbacks, and handles campus burst traffic comfortably. Redis/BullMQ can replace the queue adapter later if throughput ever outgrows Postgres.

## Retry, Backoff & Idempotency
- **Idempotency:** Every notification job gets a deterministic key (`eventType:userId:entityId:channel`). Enqueueing the same job twice is safely ignored (`P2002`).
- **Concurrency:** Workers claim rows with `SELECT ... FROM "BackgroundJob" ... FOR UPDATE SKIP LOCKED` so multiple worker processes never run the same job concurrently.
- **Retries:** Failed jobs retry with exponential backoff (`30s → 60s → 120s → 300s → 600s`) up to `maxAttempts` (default `3`).
- **Audit / Failure logs:** Every attempt writes a row to `NotificationDeliveryLog` (`SENT` or `FAILED` with safe error message).

## Providers
- **Email:** Uses `src/lib/email.ts` (Resend when `RESEND_API_KEY` + `EMAIL_FROM` are configured; terminal log in dev).
- **SMS:** Pluggable `SmsProvider` interface (`src/lib/notifications/sms-provider.ts`) with `MockSmsProvider` for development/testing.
- **Telegram (optional):** Not enabled by default; can be added as an additional channel adapter behind the same interface if JIT adopts it.
