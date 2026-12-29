---
source: src/app/system-routes.ts
source_sha256: de1472a0594d6f1774f5bff1db6ec53bf81a0a9eed48640d8c14a26713c8db0d
context_sha256: 6a9d321240bb4bf35cda8f3c49c1583df88fea7b4698c2c4a817386fb2578084
generated_at: 2026-12-29T05:13:34.121246+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/system-routes.ts

## Purpose
Defines the system-level routes that serve the process itself rather than any domain: the root ping, the liveness (`/livez`) and readiness (`/readyz`) probes, and `/.well-known/security.txt`. They sit outside `src/modules` because they belong to no business logic. The router is mounted at `/` by `app/routes.ts`.

## Key elements
- `router`: the Express `Router` exported by the file.
- `GET /`: the public ping. It returns `successResponse(response, { status: 'ok' }, 200)`. The client-facing frontend uses it for its API-down banner. It is not an orchestrator probe.
- `GET /livez`: the liveness probe. It returns 200 with an empty body, does no I/O and never checks a dependency.
- `GET /readyz`: the readiness probe. It returns 200 if `isServerReady()` is true and 503 otherwise, always with an empty body.
- `GET /.well-known/security.txt`: serves the RFC 9116 disclosure contact. It builds the body with `buildSecurityTxt(securityTxtSettings())` and sends it as `text/plain; charset=utf-8`. If `buildSecurityTxt` returns `undefined`, it calls `next()`.

## Relationships
- `src/app/routes.ts` mounts this router at `/`.
- `src/app/config.ts` supplies `securityTxtSettings()`, which is read on every security.txt request.
- `src/app/security-txt.ts` supplies `buildSecurityTxt`, which turns the settings into the file body, or `undefined` when there is none.
- `src/infrastructure/http/response.ts` supplies `successResponse`, used only by the root ping.
- `src/infrastructure/runtime/readiness.ts` supplies `isServerReady`, which decides the `/readyz` status code.
- `tests/contract/route-spec-parity.test.ts` and `tests/integration/every-route-is-rate-limited.test.ts` appear in the dependency graph as related to this file. Their contents aren't shown, so the exact checks are unknown.

## Notes
- `/livez` deliberately ignores dependencies. A failed HEALTHCHECK triggers a restart or replacement, and restarting doesn't bring a downed database back.
- `/readyz` and `/livez` return empty bodies on purpose. Orchestrator probes read only the status code, and the standard JSON envelope would add a body to an endpoint polled every few seconds.
- security.txt is an Express route, not a static file. `express.static` runs with `dotfiles: 'ignore'`, which would 404 any `.well-known` path.
- security.txt returns 404 until `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES` are set. It returns 404 again once the expiry date has passed, which is checked per request. The 404 comes from calling `next()`, so the ordinary 404 envelope mounted after this router handles it.
