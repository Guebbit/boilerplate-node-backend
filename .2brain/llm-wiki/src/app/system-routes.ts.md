---
source: src/app/system-routes.ts
generated_at: 2026-12-19T04:37:55.993182+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/system-routes.ts

## Purpose
Defines the system-level routes that serve the process itself rather than a business domain: the root ping, the liveness and readiness probes, and `security.txt`. It is mounted at `/` by `src/app/routes.ts`. It sits outside `src/modules` because these routes belong to no domain's business logic.

## Key elements
- `router`: the Express `Router` exported by this file. It holds all four routes below.
- `GET /`: a public ping that returns `{ status: 'ok' }` with 200 through `successResponse`. The frontend's API-down banner calls it. It is not an orchestrator probe.
- `GET /livez`: the liveness probe. It returns 200 with an empty body, does no I/O, and never checks a dependency.
- `GET /readyz`: the readiness probe. It returns 200 if `isServerReady()` is true and 503 otherwise, with an empty body.
- `GET /.well-known/security.txt`: the RFC 9116 disclosure contact. It builds the body with `buildSecurityTxt(securityTxtSettings())`. It sends the body as `text/plain; charset=utf-8`, or calls `next()` if the builder returns `undefined`.

## Relationships
- `src/app/routes.ts` mounts this router at `/`.
- `src/infrastructure/http/response.ts` supplies `successResponse`, used only by the root ping.
- `src/infrastructure/runtime/readiness.ts` supplies `isServerReady`, which decides the `/readyz` status.
- `src/app/security-txt.ts` supplies `buildSecurityTxt`, which renders the `/.well-known/security.txt` body.
- `src/app/config.ts` supplies `securityTxtSettings`, which is read on each `/.well-known/security.txt` request.
- `tests/contract/route-spec-parity.test.ts` is a contract test in the neighbor graph. The file itself doesn't show how it uses these routes.

## Notes
- `/livez` deliberately ignores dependencies. A failed container HEALTHCHECK triggers a restart or replacement, and a restart won't bring a downed database back.
- `/livez` and `/readyz` return empty bodies on purpose. Orchestrator probes read the status code, and the JSON envelope would add a body to endpoints polled every few seconds.
- `/.well-known/security.txt` is an Express route, not a static file, because `express.static` runs with `dotfiles: 'ignore'` and would 404 any `.well-known` path.
- `/.well-known/security.txt` returns 404 until the deployment sets `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES`. It returns 404 again once the expiry date has passed, which is checked per request.
- When no body is available, the route calls `next()`. The request then falls through to the ordinary 404 envelope mounted after this router.
