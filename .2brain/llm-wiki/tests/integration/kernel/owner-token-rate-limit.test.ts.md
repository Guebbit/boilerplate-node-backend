---
source: tests/integration/kernel/owner-token-rate-limit.test.ts
source_sha256: c14e4b516b9855b8489ba36a415e06508afd09281f094729df3c18f35c1df923
context_sha256: a8b848c2c808c80e46015df3c6b4543c1a89c92ac23fedad65d7ff08cf08418d
generated_at: 2026-12-24T04:32:17.603326+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/owner-token-rate-limit.test.ts

## Purpose
Integration test showing how a personal token (`pat_…`) is counted by the real `express-rate-limit` limiters. A token gets its own bucket in `apiKeyLimiter`, is not refunded by the address limit (an `sk_` key is), and spends its owner's budget for per-caller limits such as uploads. A person with many tokens therefore gets many per-token buckets, but no extra capacity from one address and no extra uploads beyond their session's.

## Key elements
- `Who`: interface describing a caller (`kind`: session, api_key or personal_token; optional `credential`; `owner`; `address`).
- `TOKEN_A`, `TOKEN_B`, `SESSION`, `KEY_A`, `KEY_B`: fixed callers that share owner `owner-1`.
- `HERE`, `THERE`: two client addresses used to separate address buckets.
- `limitersWith(budgets)`: loads a fresh copy of the rate-limit module through `withReloadedRateLimits`. It sets `NODE_RATE_LIMIT_MAX`, `NODE_API_KEY_RATE_LIMIT_MAX` and `NODE_UPLOAD_RATE_LIMIT_MAX`, each defaulting to 1000. It returns `rateLimiter`, `apiKeyLimiter` and `uploadLimiter`.
- `appWith(budgets)`: builds a small Express app with `trust proxy` set to 1.
  - Middleware order is the global `rateLimiter`, then a stand-in for `getAuth`.
  - The stand-in reads `x-kind`, `x-owner` and `x-credential` headers. It sets the auth-related request fields (an `AuthContext`, a `Caller`, a credential id and a credential kind) the way the real middleware does for each kind. Credentialed requests then pass through `apiKeyLimiter`.
  - Routes are `POST /route` and `POST /upload`. `/upload` is behind `uploadLimiter`.
- `send(app, who, address, route)`: issues a request through supertest with `x-forwarded-for` set. It returns the status and the `policy` read from `errors[0].details.policy` in the body.
- `statusOf(...)`: wrapper around `send` that returns only the status.
- `settle()`: waits 25 ms so the library's refund on response `finish` can run.
- Test groups:
  - "a personal token and the rate limits" covers four cases:
    - A token is stopped at its own limit (`api-key` policy) while a sibling token still answers.
    - Two tokens on one address share the `global` limit.
    - Two tokens and the owner's session share one `uploads` budget.
    - A different owner has a separate upload budget.
  - "an sk_ key and the rate limits stay as they were" covers three cases:
    - A key is refunded by the address limit and a token is not.
    - Each key has its own bucket.
    - Key uploads are separate from the session's.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: the module under test. It is imported dynamically for each case to get fresh limiter options.
- `tests/support/rate-limit-harness.ts`: provides `withReloadedRateLimits`, which sets env vars and reloads the module.
- `tests/support/stub.ts`: provides `asStub`, used to build partial `AuthContext` and `Caller` objects.
- `src/types/auth-context.ts` and `src/types/index.ts`: supply the `AuthContext` and `Caller` types, imported via `@types`.
- `src/modules/notes/tests/integration/sitemap.test.ts`: a neighbor in the dependency graph. This file does not import it, and it is not otherwise referenced here.

## Notes
- Limiters read their options once, so every case builds a new app and module copy. Tests do not share limiter state.
- The real `getAuth` wiring is deliberately not tested here. The header comment says that belongs to `authorizations.test.ts`.
- The refund test needs `settle()` between requests. Without it the refund on `finish` might not have run.
- The comment says the uploads and note-writes limits go through `credentialOrAccountOf`. Only the upload route is exercised here.
