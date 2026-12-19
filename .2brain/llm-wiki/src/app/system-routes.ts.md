---
source: src/app/system-routes.ts
generated_at: 2026-12-19T06:11:53.208945+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/system-routes.ts

## Purpose
Defines the system-level Express routes that serve the process itself instead of a business domain: the root ping, the liveness and readiness probes, and the RFC 9116 security contact endpoint. `src/app/routes.ts` mounts the router at `/`. The routes live here rather than in `src/modules` because they belong to no domain's business logic.

## Key elements
- `router`: the exported Express `Router` holding all four routes.
- `GET /`: public ping that returns `{ status: 'ok' }` with a 200 through `successResponse`. The frontend's API-down banner calls it. It is not an orchestrator probe.
- `GET /livez`: liveness probe. It returns 200 with an empty body and does no I/O. It never checks dependencies.
- `GET /readyz`: readiness probe. It returns 200 if `isServerReady()` is true and 503 otherwise, with an empty body.
- `GET /.well-known/security.txt`: serves the disclosure contact. It builds the body with `buildSecurityTxt(securityTxtSettings())` and sends it as `text/plain; charset=utf-8`. If the builder returns `undefined`, it calls `next()`.

## Relationships
- `src/app/routes.ts` mounts this router at `/`.
- `src/infrastructure/http/response.ts` supplies `successResponse` for the root ping.
- `src/infrastructure/runtime/readiness.ts` supplies `isServerReady()` for `/readyz`.
- `src/app/security-txt.ts` supplies `buildSecurityTxt`, which renders the disclosure-contact body.
- `src/app/config.ts` supplies `securityTxtSettings()`, which is read on every request to the security contact endpoint.
- `tests/contract/route-spec-parity.test.ts` is a related contract test. The file content doesn't show how it checks these routes. A comment in `/readyz` points to "the contract" as the reason for the empty body.

## Notes
- `/livez` deliberately ignores dependencies. A failed liveness check triggers a container restart, and restarting does not bring a downed database back. The code comment links to `docs/operate/health-checks.md#liveness-and-readiness`.
- `/livez` and `/readyz` return empty bodies, not the standard response envelope. Orchestrator probes read only the status code, and the envelope would add a body to endpoints polled every few seconds.
- The security contact endpoint is an Express route, not a static file, because `express.static` runs with `dotfiles: 'ignore'` and would 404 any `.well-known` path.
- The security contact endpoint returns 404 until the deployment sets `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES`. It returns 404 again once the expiry date has passed, which is checked per request. The 404 comes from calling `next()`, which falls through to the ordinary 404 envelope mounted after this router.
