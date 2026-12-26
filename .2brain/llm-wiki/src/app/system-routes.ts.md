---
source: src/app/system-routes.ts
source_sha256: de1472a0594d6f1774f5bff1db6ec53bf81a0a9eed48640d8c14a26713c8db0d
context_sha256: 12f1c3027962644305383bf046ed4180d323b95a7f6f107d649fb84a94c856a7
generated_at: 2026-12-24T23:40:40.851032+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/system-routes.ts

## Purpose
Defines the system-level Express routes that serve the process itself rather than a business domain: the root ping, liveness and readiness probes, and the `security.txt` disclosure endpoint. It sits outside `src/modules` because these routes belong to no domain's business logic. `src/app/routes.ts` mounts its router at `/`.

## Key elements
- `router`: the exported Express `Router` holding all the routes below.
- `GET /`: the public, client-facing ping. It returns `{ status: 'ok' }` with status 200 through `successResponse`. The frontend's API-down banner calls it. It is not an orchestrator probe.
- `GET /livez`: the liveness probe. It returns 200 with an empty body, does no I/O, and never checks a dependency.
- `GET /readyz`: the readiness probe. It returns 200 if `isServerReady()` is true and 503 otherwise, with an empty body.
- `GET /.well-known/security.txt`: serves the RFC 9116 disclosure contact as `text/plain; charset=utf-8`. It builds the body with `buildSecurityTxt(securityTxtSettings())`. If no body is produced, it calls `next()`.

## Relationships
- `src/app/routes.ts` mounts this router at `/`.
- `src/app/security-txt.ts` supplies `buildSecurityTxt`, which produces the file body or `undefined`.
- `src/app/config.ts` supplies `securityTxtSettings()`, which feeds `buildSecurityTxt`.
- `src/infrastructure/runtime/readiness.ts` supplies `isServerReady()`, which drives `/readyz`.
- `src/infrastructure/http/response.ts` supplies `successResponse`, used only by the root ping.
- `tests/contract/route-spec-parity.test.ts` is a related contract test. The file's own comments don't say how it uses these routes.

## Notes
- The probes return empty bodies on purpose. Orchestrators read only the status code, and the standard envelope would add a body to endpoints polled every few seconds.
- `/livez` deliberately ignores dependencies. A failed container HEALTHCHECK triggers a restart or replacement, and that would not bring back a downed database.
- The `security.txt` endpoint is an Express route and not a static file. `express.static` runs with `dotfiles: 'ignore'`, which would 404 any `.well-known` path.
- The `security.txt` endpoint returns 404 until the deployment sets `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES`. It returns 404 again once the expiry date has passed, which is checked on each request. The 404 comes from calling `next()`, so the request falls through to the ordinary 404 envelope mounted after this router.
