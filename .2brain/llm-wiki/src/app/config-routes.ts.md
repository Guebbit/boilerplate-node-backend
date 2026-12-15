---
source: src/app/config-routes.ts
source_sha256: 8a079231d941829e7de1075928079b54a55c61b727f8281cd4b88a52fd95574f
context_sha256: 326dec4b52732ee863ac5f74751b1e775c5f2a14cd2c15941739c4cdf22007f2
generated_at: 2026-12-14T10:25:44.056820+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/config-routes.ts

## Purpose
Defines the public `GET /config` endpoint, which returns what a client needs before it has a session: the support email (`NODE_SUPPORT_EMAIL`) plus a member contributed by each enabled module that has pre-sign-in data (e.g. `operator`). It lives outside any module because the combined answer belongs to no single module owner. It composes module parts without naming any module, and works with `supportEmail` alone in a build with no modules.

## Key elements
- `router`: an Express `Router` with the single route `GET /config`, mounted at `/` by `src/app/routes.ts`.
- `CACHE_CONTROL` (`'public, max-age=60'`): the cache header applied to successful responses. The values come from the environment at boot, so nothing in the answer changes per request.
- `GET /config` handler:
  - Calls each enabled module's optional `publicConfig()`, treating a missing one as `{}`, and awaits all of them with `Promise.all`.
  - Starts the answer as `{ supportEmail: supportEmail() }`, then `Object.assign`s each module's part into it.
  - Sends the result with `successResponse<Partial<Config>>`.
  - On rejection, `catchAs(response, 'getConfig')` handles the error.

## Relationships
- `src/app/routes.ts`: mounts this file's `router` at `/`.
- `src/modules.ts`: supplies `enabledModules`, whose `publicConfig` hooks feed the response.
- `src/infrastructure/adapters/config.ts`: provides `supportEmail()`.
- `src/infrastructure/http/response.ts`: provides `successResponse`, which sends the answer.
- `src/infrastructure/http/controller.ts`: provides `catchAs`, which handles errors.
- `src/types/index.ts`: provides the `Config` type, used as `Partial<Config>`.
- `tests/contract/route-spec-parity.test.ts` and `tests/integration/language-neutral-routes.test.ts`: test coverage for the route. The file itself says the full `Config` shape is held by a config contract test.

## Notes
- The `Cache-Control` header is set only on success, overriding the app-wide `no-store` default (as the sitemap does), so a failure is never cached.
- The response is typed `Partial<Config>` because which members exist depends on the enabled modules.
- Modules must not share keys: the merge is a plain `Object.assign`, so a later module would overwrite an earlier one on a clash.
- A `publicConfig` rejection, for example from an unsupported `NODE_ANTIBOT_PROVIDER` or `NODE_ANTIBOT_EMAIL_POLICY`, fails the whole request through `catchAs`.
