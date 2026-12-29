---
source: src/app/config-routes.ts
source_sha256: 8a079231d941829e7de1075928079b54a55c61b727f8281cd4b88a52fd95574f
context_sha256: e43b2923d1c857daa237f437414f8ef7fb92638cb7da295b529e66da60606654
generated_at: 2026-12-29T05:12:42.834925+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/config-routes.ts

## Purpose
Defines the public `GET /config` endpoint. It returns what a client needs before it has a session: the support email (`NODE_SUPPORT_EMAIL`) plus one member from each enabled module that has pre-sign-in data, such as `operator`. The file belongs to no single module. Each module owns its own part, and this file composes the parts without naming any module. With no modules enabled, the endpoint still exists and returns only `supportEmail`.

## Key elements
- `router`: an Express `Router` holding the `/config` route. `app/routes.ts` mounts it at `/`.
- `GET /config` handler:
  - Calls `publicConfig()` on every entry in `enabledModules`. A module with no `publicConfig` contributes `{}`.
  - Starts the answer with `{ supportEmail: supportEmail() }`, then merges each module's part into it with `Object.assign`. Modules add their own keys and none share a key.
  - Sends the result with `successResponse<Partial<Config>>`.
- `CACHE_CONTROL` (`'public, max-age=60'`): the cache header applied to successful responses.

## Relationships
- `src/app/routes.ts`: mounts this router at `/`.
- `src/modules.ts`: supplies `enabledModules`, whose optional `publicConfig` functions feed the answer.
- `src/infrastructure/adapters/config.ts`: supplies `supportEmail()`.
- `src/infrastructure/http/response.ts`: supplies `successResponse`, which sends the payload.
- `src/infrastructure/http/controller.ts`: supplies `catchAs`, which handles rejections under the name `'getConfig'`.
- `src/types/index.ts`: supplies the `Config` type.
- Tests:
  - `tests/contract/route-spec-parity.test.ts`, `tests/integration/every-route-is-rate-limited.test.ts` and `tests/integration/language-neutral-routes.test.ts` are listed as graph neighbors, so they exercise the route set.
  - The source comment says a config contract test holds the full `Config` shape.

## Notes
- The `Cache-Control` header is set only on success. It overrides the app-wide `no-store` default, as the sitemap does, so a failure response is never cached.
- Cached answers can be up to a minute stale. Nothing in the answer is live per request, because every piece is read from the environment at boot.
- If any module's `publicConfig` rejects, the whole request fails through `catchAs`. For example, `NODE_ANTIBOT_PROVIDER` or `NODE_ANTIBOT_EMAIL_POLICY` may name something the build doesn't have.
- The answer is typed `Partial<Config>`, because which members exist depends on which modules are enabled.
