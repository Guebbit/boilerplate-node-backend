---
source: src/infrastructure/http/middlewares/antibot-log.ts
source_sha256: 0d01d7f199fd5da4a740683927980d54c0ee0c788a5453f37850268c8839acf5
context_sha256: 447684409e7a7dca59e7d309089c998d3823a21ec2e8df71e971b0c4d9a7edc0
generated_at: 2026-12-14T07:50:29.973225+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/antibot-log.ts

## Purpose
Provides the single shared log line and the single HTTP-refusal shape used by every anti-automation rung. A `rung` field distinguishes a rate-limit refusal from an email-policy or human-challenge one in the same log stream, so each module doesn't write its own message format.

## Key elements
- **`AntibotRung`** — type: `'rate-limit' | 'email-policy' | 'human-challenge'`. Matches the names the human-challenge module's `GET /config` entry publishes under `rungs`.
- **`logAntibotRefusal(rung, method, path, status)`** — emits `logger.warn("Antibot refused <method> <path>", { rung, method, route, statusCode })`. It takes plain strings and a number instead of `Request`/`Response` so it can also be called from a service (rung 2's email-policy check), not just from middleware. The log call is wrapped in Stryker disable/restore comments, so it is excluded from mutation testing.
- **`refuseAntibot(rung, request, response, status, errors)`** — calls `logAntibotRefusal` using `request.method` and `request.path`, then returns `rejectResponse(response, status, errors)`. The caller chooses the status, code and message.

## Relationships
- **`adapters/logger`** — supplies the `logger` used for the warn-level log.
- **`http/response`** — supplies `rejectResponse` and the `ResponseErrorItem` type. Refusals go out through this shared error envelope.
- **`middlewares/rate-limit`** and **`middlewares/human-challenge`** — the rung modules this file serves. Their `rate-limit` and `human-challenge` rung names come from `AntibotRung`.

## Notes
- `refuseAntibot` deliberately avoids express-rate-limit's own plain-text body, so refusals use the shared error envelope.
- Status codes are not normalized: a 429 and a 403 mean different things, so the caller decides.
- `status` is whatever the caller actually answers. Rung 2's 201 ruse logs its true status here even though the response itself reports a different one.
