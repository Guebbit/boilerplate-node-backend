---
source: src/app/system-routes.ts
generated_at: 2026-12-14T07:37:42.087402+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/system-routes.ts

## Purpose
Defines the system-level Express routes that serve the process itself rather than a business domain: the root ping, the liveness (`/livez`) and readiness (`/readyz`) probes, and `/.well-known/security.txt`. It is mounted at `/` by `src/app/routes.ts` and kept out of `src/modules` because it holds no domain logic.

## Key elements
- `router`: the exported Express `Router` carrying all four routes.
- `GET /`: the public, client-facing ping. It returns `{ status: 'ok' }` with a 200 through `successResponse`. The frontend's API-down banner calls it. It is not an orchestrator probe.
- `GET /livez`: liveness probe. It returns 200 with an empty body and does no I/O. It never checks dependencies.
- `GET /readyz`: readiness probe. It returns 200 if `isServerReady()` is true and 503 otherwise, with an empty body.
- `GET /.well-known/security.txt`: serves the RFC 9116 disclosure contact as `text/plain; charset=utf-8`. The body comes from `buildSecurityTxt(securityTxtSettings())`. If that returns `undefined`, it calls `next()`.

## Relationships
- `src/app/routes.ts`: mounts this router at `/`.
- `src/app/config.ts`: supplies `securityTxtSettings()`, which is read on each request to the security.txt route.
- `src/app/security-txt.ts`: supplies `buildSecurityTxt`, which turns the settings into the file body, or `undefined` when it should not be served.
- `src/infrastructure/http/response.ts`: supplies `successResponse`, used only by the root ping.
- `src/infrastructure/runtime/readiness.ts`: supplies `isServerReady()`, which drives the `/readyz` status code.
- `tests/contract/route-spec-parity.test.ts`: a contract test related to this file in the graph. The file itself does not say what it checks.

## Notes
- The probes return empty bodies on purpose. Orchestrators read the status code, and the normal envelope would add a body to endpoints polled every few seconds.
- `/livez` deliberately ignores dependencies. A failed container healthcheck triggers a restart, which would not fix a downed database.
- The security.txt route is an Express route and not a static file, because `express.static` runs with `dotfiles: 'ignore'` and would 404 any `.well-known` path.
- The security.txt route returns 404 until `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES` are set, and again after the expiry date passes (checked per request). It falls through to the ordinary 404 envelope mounted after this router.
- Further operational detail is referenced in `docs/operate/health-checks.md#liveness-and-readiness`.
