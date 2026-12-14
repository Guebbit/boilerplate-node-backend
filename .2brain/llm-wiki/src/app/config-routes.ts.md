---
source: src/app/config-routes.ts
source_sha256: 8a079231d941829e7de1075928079b54a55c61b727f8281cd4b88a52fd95574f
context_sha256: 326dec4b52732ee863ac5f74751b1e775c5f2a14cd2c15941739c4cdf22007f2
generated_at: 2026-12-14T07:35:43.597257+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/config-routes.ts

## Purpose
Defines the public `GET /config` endpoint, which returns what a client needs before it has a session: the support email (`NODE_SUPPORT_EMAIL`) plus a member from each enabled module that has pre-sign-in information (for example `operator`). It lives in `app/` rather than in a module because the answer belongs to no single module. Each module supplies its own part and this file composes them without naming any. With no modules enabled, it still works and returns `supportEmail` alone.

## Key elements
- `router`: an Express `Router` holding the `GET /config` handler. `src/app/routes.ts` mounts it at `/`.
- `GET /config` handler:
  - Calls each enabled module's optional `publicConfig()`, with `{}` as the fallback for modules that don't define it, and awaits all of them with `Promise.all`.
  - Builds a `Partial<Config>` that starts with `supportEmail: supportEmail()`, then `Object.assign`s each module's part into it. The keys are expected not to overlap.
  - Sends the result with `successResponse`.
  - Passes any rejection to `catchAs(response, 'getConfig')`.
- `CACHE_CONTROL`: `'public, max-age=60'`.

## Relationships
- `src/app/routes.ts`: mounts this router at `/`.
- `src/modules.ts`: provides `enabledModules`, whose `publicConfig` functions are the source of the response members.
- `src/infrastructure/adapters/config.ts`: provides `supportEmail()`.
- `src/infrastructure/http/response.ts`: provides `successResponse`, which formats the success body.
- `src/infrastructure/http/controller.ts`: provides `catchAs`, which handles errors from the promise chain.
- `src/types/index.ts`: provides the `Config` type. The handler uses `Partial<Config>` because the members present depend on which modules are enabled.
- `tests/contract/route-spec-parity.test.ts` and `tests/integration/language-neutral-routes.test.ts`: test coverage for the route. The file's own comments say the full `Config` shape is checked by a config contract test.

## Notes
- The `Cache-Control` header is set only on success, overriding the app-wide `no-store` default (as the sitemap does), so that a failure is never cached.
- Everything in the answer is read from the environment at boot, so the 60-second cache only delays how soon a restart becomes visible.
- A module's `publicConfig` can reject, for example when `NODE_ANTIBOT_PROVIDER` or `NODE_ANTIBOT_EMAIL_POLICY` names something this build doesn't have. The route then returns the error through `catchAs` rather than a partial answer.
