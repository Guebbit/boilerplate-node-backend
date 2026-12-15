---
source: src/infrastructure/http/middlewares/antibot-log.ts
source_sha256: 0d01d7f199fd5da4a740683927980d54c0ee0c788a5453f37850268c8839acf5
context_sha256: 46dd82454c5804ad593381fbe608a06e053bcf0a4a43f7633afeea13813a4288
generated_at: 2026-12-14T10:41:15.872464+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/antibot-log.ts

## Purpose
Provides the single log line and single HTTP-refusal shape shared by every anti-automation rung. A `rung` field distinguishes rate-limit, email-policy, and human-challenge refusals in one log stream, so each rung doesn't write its own message format.

## Key elements
- `AntibotRung` — type union: `'rate-limit' | 'email-policy' | 'human-challenge'`. Matches the names the human-challenge module's `GET /config` entry publishes under `rungs`.
- `logAntibotRefusal(rung, method, path, status)` — warn-logs `Antibot refused <method> <path>` with metadata `{ rung, method, route, statusCode }`. It takes primitives instead of `Request`/`Response` so rung 2's email-policy check, which runs inside a service rather than a middleware, can call it too. `status` is the status the caller actually answers with or, for rung 2's 201 ruse, the true status (the response itself lies about it).
- `refuseAntibot(rung, request, response, status, errors)` — calls `logAntibotRefusal` with `request.method` and `request.path`, then returns `rejectResponse(response, status, errors)`. It answers through the shared error envelope, never express-rate-limit's plain-text body. The caller chooses the status, code, and message.

## Relationships
- `src/infrastructure/adapters/logger.ts` — supplies `logger`, used for the `warn` call.
- `src/infrastructure/http/response.ts` — supplies `rejectResponse` and the `ResponseErrorItem` type for the error envelope.
- `src/infrastructure/http/middlewares/rate-limit.ts` and `human-challenge.ts` — the middleware rungs whose names appear in `AntibotRung`, which they use for refusals.
- `src/modules/account/controllers/post-signup.ts` — related through the dependency graph. The file itself doesn't show how they interact; the email-policy rung (rung 2) is the one that logs from a service.

## Notes
- The log call is wrapped in `// Stryker disable all` / `// Stryker restore all`, so it is excluded from mutation testing.
- A logged `status` can differ from what the client sees (the rung 2 201 ruse).
