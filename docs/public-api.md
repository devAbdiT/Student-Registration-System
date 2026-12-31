# Integrations & Public API v1 (Phase P12)

All external integrations live behind adapter interfaces under `src/lib/integrations/` with deterministic mocks for development and testing. **No external provider calls are scattered through pages or actions.**

## Adapters Included

| Integration | File | Status | Environment Variables |
| --- | --- | --- | --- |
| University SSO | `src/lib/integrations/sso.ts` | Mock adapter | `SSO_ISSUER_URL`, `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET` |
| Finance Clearance → Holds | `src/lib/integrations/finance.ts` | Mock adapter (`*999` = unpaid) | `FINANCE_API_URL`, `FINANCE_API_KEY` |
| Library Status | `src/lib/integrations/library.ts` | Mock adapter (`*888` = overdue) | `LIBRARY_API_URL`, `LIBRARY_API_KEY` |
| Payment Gateway | `src/lib/integrations/payment.ts` | Mock adapter (**disabled by default**) | `PAYMENT_GATEWAY_ENABLED=false` |
| Resilience (Timeouts/Retries) | `src/lib/integrations/resilience.ts` | Active (`4s` timeout, `2` retries) | — |

> **Payment notice:** `PAYMENT_GATEWAY_ENABLED` defaults to `false`. Do **not** integrate a live payment gateway until formally approved by JIT leadership and verified against the provider's official documentation.

## Public API v1
- **Endpoint:** `GET /api/v1/catalog?page=1&pageSize=25`
- **Auth:** Send `X-API-Key: <raw_key>`. Server compares its SHA-256 hash against `PUBLIC_API_KEY_HASH` in constant time (`crypto.timingSafeEqual`).
- **Rate Limit:** 60 requests / minute per IP via the shared PostgreSQL rate limiter (`429` + `Retry-After`).
- **Generate a key hash:**
  ```bash
  node -e "const c=require('crypto'); console.log(c.createHash('sha256').update(process.argv[1]).digest('hex'))" "your-raw-api-key"
  ```

## Webhook Signing
Outbound webhook payloads are signed with HMAC-SHA256 (`signWebhookPayload` / `verifyWebhookSignature` in `src/lib/integrations/api-keys.ts`). Consumers verify the hex digest using their shared secret stored only in environment variables.
