---
source: src/app/system-routes.ts
source_sha256: de1472a0594d6f1774f5bff1db6ec53bf81a0a9eed48640d8c14a26713c8db0d
context_sha256: 6a9d321240bb4bf35cda8f3c49c1583df88fea7b4698c2c4a817386fb2578084
generated_at: 2026-12-29T06:00:38.437496+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/system-routes.ts

## Purpose
Defines the system-level routes that serve the process itself rather than a business domain: the root ping, the liveness (`/livez`) and readiness (`/readyz`) probes, and `/.well-known/security.txt`. It lives in `src/app` instead of `src/modules` because these routes belong to no domain's business logic. `app/routes.ts` mounts the router at `/`.

## Key elements
- **`router`**: the Express `Router` exported by this file, with four GET routes.
- **`GET /`**: the public ping, which returns `{ status: 'ok' }` with a 200 through `successResponse`. The client-facing frontend calls it for its API-down banner. It is not an orchestrator probe.
- **`GET /livez`**: the liveness probe. It does no I/O, returns 200 with an empty body, and never checks a dependency. A failing liveness check triggers a container restart, and a restart wouldn't bring a downed database back.
- **`GET /readyz`**: the readiness probe. It returns an empty body with 200 if `isServerReady()` is true, otherwise 503. The body is empty because probes read the status code, and the JSON envelope would add cost to an endpoint that is polled constantly.
- **`GET /.well-known/security.txt`**: serves the RFC 9116 disclosure contact as `text/plain; charset=utf-8`. The body comes from `buildSecurityTxt(securityTxtSettings())`. If that returns `undefined`, the handler calls `next()`.

## Relationships
- **`src/app/routes.ts`**: mounts this router at `/`.
- **`src/app/config.ts`**: provides `securityTxtSettings()`, which is read on every security.txt request.
- **`src/app/security-txt.ts`**: provides `buildSecurityTxt`, which turns the settings into the file body, or `undefined` when there is nothing to serve.
- **`src/infrastructure/http/response.ts`**: provides `successResponse`, used only by the root ping.
- **`src/infrastructure/runtime/readiness.ts`**: provides `isServerReady()`, which decides the `/readyz` status code.
- **`tests/contract/route-spec-parity.test.ts`** and **`tests/integration/every-route-is-rate-limited.test.ts`**: test files related to this file in the dependency graph. They presumably cover the routes defined here, but the file itself does not show how.

## Notes
- security.txt is deliberately an Express route and not a static file. `express.static` runs with `dotfiles: 'ignore'`, which would 404 any `.well-known` path.
- security.txt returns 404 until the deployment sets `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES`. It returns 404 again once the expiry date has passed, because that is checked per request. The 404 comes from calling `next()`, so the request falls through to the ordinary 404 envelope mounted after this router.
- `/livez` and `/readyz` bypass the standard response envelope on purpose.
