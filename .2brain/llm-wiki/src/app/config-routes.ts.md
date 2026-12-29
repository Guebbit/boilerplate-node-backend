---
source: src/app/config-routes.ts
source_sha256: 8a079231d941829e7de1075928079b54a55c61b727f8281cd4b88a52fd95574f
context_sha256: e43b2923d1c857daa237f437414f8ef7fb92638cb7da295b529e66da60606654
generated_at: 2026-12-29T05:59:48.583627+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/config-routes.ts

## Purpose
Defines the public `GET /config` endpoint. It returns what a client needs before it has a session: the support email (`NODE_SUPPORT_EMAIL`) plus a member from each enabled module that has pre-sign-in information (for example, `operator`, who runs the site). The file lives outside any module because the answer belongs to no single module owner. Each module supplies its own part, and this file composes them without naming any module. With no modules enabled, the endpoint still exists and returns only `supportEmail`.

## Key elements
- `router`: an Express `Router`, mounted at `/` by `app/routes.ts`.
- `GET /config` handler:
  - Calls `publicConfig?.()` on every entry in `enabledModules`, using `{}` for modules that don't define it, and runs the calls with `Promise.all`.
  - Builds a `Partial<Config>` that starts with `{ supportEmail: supportEmail() }`.
  - Merges each module's part into it with `Object.assign`. Modules are expected to add disjoint keys.
  - Sends the result with `successResponse`.
  - Passes any rejection to `catchAs(response, 'getConfig')`.
- `CACHE_CONTROL`: `'public, max-age=60'`.

## Relationships
- `src/app/routes.ts` mounts this router.
- `src/modules.ts` supplies `enabledModules`, whose optional `publicConfig` hooks feed the response.
- `src/infrastructure/adapters/config.ts` supplies `supportEmail()`.
- `src/infrastructure/http/response.ts` supplies `successResponse`.
- `src/infrastructure/http/controller.ts` supplies `catchAs`, which handles errors.
- `src/types/index.ts` supplies the `Config` type.
- Tests:
  - `tests/contract/route-spec-parity.test.ts`, `tests/integration/every-route-is-rate-limited.test.ts` and `tests/integration/language-neutral-routes.test.ts` cover this route as part of their route-wide checks.
  - The source comment says the config contract test holds the full `Config` shape. That test is not among the listed neighbors.

## Notes
- `Cache-Control` is set only on success, which overrides the app-wide `no-store` default (as the sitemap does). A failed response is therefore never cached.
- The one-minute cache is safe because every piece is read from the environment at boot, so nothing varies per request.
- A rejection from a module's `publicConfig` produces an error response. One example is `NODE_ANTIBOT_PROVIDER` or `NODE_ANTIBOT_EMAIL_POLICY` naming something the build doesn't have.
- The response is typed `Partial<Config>` because the present members depend on the enabled modules.
