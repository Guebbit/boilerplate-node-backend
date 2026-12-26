---
source: src/app/system-routes.ts
source_sha256: de1472a0594d6f1774f5bff1db6ec53bf81a0a9eed48640d8c14a26713c8db0d
context_sha256: 12f1c3027962644305383bf046ed4180d323b95a7f6f107d649fb84a94c856a7
generated_at: 2026-12-24T23:29:25.955142+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/system-routes.ts

## Purpose
Defines the process-level HTTP routes that belong to no domain module: the root ping, the liveness and readiness probes, and the `security.txt` disclosure file. It lives in `src/app` rather than `src/modules` because it holds no business logic. `src/app/routes.ts` mounts it at `/`.

## Key elements
- `router`: the Express `Router` exported by the file.
- `GET /`: public ping that returns `{ status: 'ok' }` with a 200 through `successResponse`. The frontend's API-down banner calls it. It is not an orchestrator probe.
- `GET /livez`: liveness probe. It returns an empty 200 and does no I/O. It never checks dependencies.
- `GET /readyz`: readiness probe. It returns an empty 200 when `isServerReady()` is true and an empty 503 otherwise.
- `GET /.well-known/security.txt`: RFC 9116 disclosure contact. It builds the body with `buildSecurityTxt(securityTxtSettings())` and sends it as `text/plain; charset=utf-8`. If the builder returns `undefined`, it calls `next()`.

## Relationships
- `src/app/routes.ts` mounts this router at `/`.
- `src/infrastructure/http/response.ts` provides `successResponse`, which is used only by the root ping.
- `src/infrastructure/runtime/readiness.ts` provides `isServerReady`, which decides the `/readyz` status code.
- `src/app/security-txt.ts` provides `buildSecurityTxt`, which renders the `security.txt` body.
- `src/app/config.ts` provides `securityTxtSettings`, which supplies the settings passed to `buildSecurityTxt`.
- `tests/contract/route-spec-parity.test.ts` is a contract test linked to this file in the dependency graph. The file's own comments mention "the contract" for the empty probe bodies, but they don't name the test.

## Notes
- `/livez` deliberately ignores dependencies. A container HEALTHCHECK restarts or replaces the container on failure, and a restart would not bring a downed database back.
- `/livez` and `/readyz` return empty bodies on purpose. Orchestrators read only the status code, and the standard envelope would add a body to endpoints polled every few seconds.
- `security.txt` is an Express route rather than a static file. `express.static` runs with `dotfiles: 'ignore'`, which would 404 any `.well-known` path.
- `security.txt` returns 404 until the deployment sets `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES`. It returns 404 again once the expiry date has passed, and this is checked on every request. The 404 comes from calling `next()`, so the request falls through to the ordinary 404 envelope mounted after this router.
