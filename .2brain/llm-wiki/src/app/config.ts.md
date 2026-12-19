---
source: src/app/config.ts
generated_at: 2026-12-19T06:11:11.271286+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/config.ts

## Purpose
Defines the app tier's own configuration (HTTP server bounds, trust-proxy hops, security.txt contact fields) and assembles the single list of every config slice a process validates at boot. Infrastructure, kernel, and app slices are judged together so a deployment's whole environment is checked in one pass, whether the process starts via `createApp()` or a script.

## Key elements
- `appConfig`: `defineConfig` slice named `app`. Its variables are:
  - `NODE_JSON_BODY_LIMIT` (default `100kb`)
  - `NODE_HTTP_HEADERS_TIMEOUT_MS` (default 15000)
  - `NODE_HTTP_REQUEST_TIMEOUT_MS` (default 2 minutes)
  - `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS` (default 5000)
  - `NODE_TRUST_PROXY_HOPS` (default 0)
  - `NODE_SECURITY_CONTACT`, `NODE_SECURITY_EXPIRES` and `NODE_SECURITY_POLICY_URL` (plain text)
- `infrastructureRateLimits` (module-private): a rate-limit budget slice built from `INFRASTRUCTURE_RATE_LIMITS`, for budgets no single module owns.
- `securityTxtSettings()`: returns `appConfig()` merged with `NODE_URL` from `siteConfig()`, for the security.txt builders.
- `APP_CONFIG_SLICES`: the list of non-module slices, each mapped to `.slice`. It covers:
  - runtime: node environment, logging, server, database, tracing
  - security: pseudonym, PII
  - adapters: mail, queue, redis, image, outbound, antibot
  - HTTP: site, rate limit, upload, response cache, idempotency, SSE
  - other infrastructure: locale, persistence, analytics
  - kernel: reauth, outbox
  - app
  - three provider probes: mail transport, human challenge provider, analytics provider
- `allConfigSlices(appModules)`: `APP_CONFIG_SLICES` followed by `moduleConfigSlices(appModules)`.
- `assertProcessConfig()`: calls `assertConfig` over `allConfigSlices(enabledModules)`. It throws `ConfigError` on a bad environment.

## Relationships
- **Defines with:** `src/infrastructure/config/define.ts` supplies `defineConfig`, `assertConfig` and `ConfigSlice`. `src/infrastructure/config/fields.ts` supplies the `int` and `text` field builders.
- **Slices pulled in from:** `src/infrastructure/adapters/config.ts`, `src/infrastructure/http/config.ts` and `src/infrastructure/http/middlewares/rate-limit.ts` (`INFRASTRUCTURE_RATE_LIMITS`).
- **Probes from:** `src/infrastructure/adapters/antibot-providers/index.ts` and `src/infrastructure/adapters/mail-transports.ts`.
- **Time constant:** `src/domain-primitives/time.ts` supplies `MINUTE_MS`.
- **Consumers:** `src/app/security-txt.ts` imports the `SecurityTxtSettings` type that `securityTxtSettings()` returns. The doc comments say `registerModules` and `runScript` (`scripts/run-script.ts`) read `APP_CONFIG_SLICES`, and that `runScript` calls `assertProcessConfig`. The other neighbors (`src/app.ts`, `src/app/security.ts`, `src/app/system-routes.ts`, `src/app/worker-process.ts`, `scripts/setup/required-keys.ts`) are related through the dependency graph. This file's content doesn't show how they use it.
- **Module slices:** module-owned slices arrive via `moduleConfigSlices` in `@kernel/module-config`. The enabled modules come from `../modules`.

## Notes
- Provider probes (`mailTransportProbe`, `humanChallengeProviderProbe`, `analyticsProviderProbe`) reject a mistyped provider name at boot. Their valid names live in registries that import their own config, so the typo would otherwise surface only on the first request.
- A new infrastructure or kernel config slice must be added to `APP_CONFIG_SLICES`, or boot validation won't check it. Module slices come from each module's manifest (`AppModule.config`) instead.
- `assertProcessConfig` is for entry points that skip `createApp()`. The comments say `registerModules` does the equivalent validation at app boot.
- See `docs/operate/configuration.md#who-owns-what`.
