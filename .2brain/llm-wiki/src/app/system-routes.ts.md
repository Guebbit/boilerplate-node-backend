---
source: src/app/system-routes.ts
generated_at: 2026-12-14T10:28:05.198408+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/system-routes.ts

## Purpose
Defines the system-level Express routes that serve the process itself rather than any business domain: the root ping, the `/livez` and `/readyz` probes, and the `/.well-known/security.txt` route. It lives outside `src/modules` because these routes belong to no domain's logic.

## Key elements
- `router` — the exported Express `Router`, mounted at `/` by `src/app/routes.ts`.
- `GET /` — client-facing public ping. Returns `{ status: 'ok' }` with status 200 via `successResponse`. The frontend's API-down banner calls it. It is not an orchestrator probe.
- `GET /livez` — liveness probe. Returns 200 with an empty body, does no I/O, and never checks a dependency.
- `GET /readyz` — readiness probe. Returns an empty body with 200 if `isServerReady()` is true, otherwise 503.
- `GET /.well-known/security.txt` — RFC 9116 disclosure contact route. Builds the body with `buildSecurityTxt(securityTxtSettings())` and sends it as `text/plain; charset=utf-8`. If the builder returns `undefined`, it calls `next()`.

## Relationships
- `src/app/routes.ts` mounts this router at `/`.
- `src/app/config.ts` supplies `securityTxtSettings()`, which is read on each request to the security.txt route.
- `src/app/security-txt.ts` supplies `buildSecurityTxt`, which turns those settings into the response body, or `undefined` when there is none.
- `src/infrastructure/http/response.ts` supplies `successResponse`, used only by the root ping.
- `src/infrastructure/runtime/readiness.ts` supplies `isServerReady()`, which drives the `/readyz` status code.
- `tests/contract/route-spec-parity.test.ts` is a contract test. The file's comments refer to "the contract" for the empty `/readyz` body, but the file's content doesn't show what this test checks.

## Notes
- `/livez` deliberately ignores dependencies. A container HEALTHCHECK restarts or replaces the container on failure, and a restart would not bring back a downed database.
- The probes return empty bodies rather than the standard response envelope. Orchestrators read only the status code, and the envelope would add a body to an endpoint polled every few seconds.
- The security.txt route is an Express route, not a static file. `express.static` runs with `dotfiles: 'ignore'`, which would 404 any `.well-known` path.
- The security.txt route returns 404 until the deployment sets `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES`, and again after that expiry date passes (checked per request). It does this by calling `next()`, so the request falls through to the ordinary 404 envelope mounted after this router.
