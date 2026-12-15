---
source: src/app/config.ts
generated_at: 2026-12-14T10:26:01.089809+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/config.ts

## Purpose
Defines the app tier's own configuration and assembles the single list of every config slice a boot validates. It lets a deployment's whole environment be judged in one pass, so a bad or mistyped value is refused at startup rather than on the first request.

## Key elements
- `appConfig`: a config slice named `app`. It holds the JSON body limit (`NODE_JSON_BODY_LIMIT`, default `100kb`) and the HTTP headers, request and keep-alive timeouts (defaults 15s, 2 minutes and 5s). It also holds `NODE_TRUST_PROXY_HOPS` (default 0) and the `/.well-known/security.txt` fields `NODE_SECURITY_CONTACT`, `NODE_SECURITY_EXPIRES` and `NODE_SECURITY_POLICY_URL`.
- `infrastructureRateLimits` (not exported): a rate-limit budget slice named `infrastructure-rate-limits`, built from `INFRASTRUCTURE_RATE_LIMITS`.
- `securityTxtSettings()`: returns the parsed `appConfig()` values plus `NODE_URL` from `siteConfig()`, as `SecurityTxtSettings`.
- `APP_CONFIG_SLICES`: every infrastructure, kernel and app slice that no module owns. Each accessor is mapped to its `.slice`. It includes the provider probes for mail transport, human-challenge antibot and analytics.
- `allConfigSlices(appModules)`: `APP_CONFIG_SLICES` followed by `moduleConfigSlices(appModules)`.
- `assertProcessConfig()`: calls `assertConfig` on `allConfigSlices(enabledModules)`. It throws `ConfigError` on any problem.

## Relationships
- **Config framework:** uses `defineConfig`/`assertConfig` from `src/infrastructure/config/define.ts` and the `int`/`text` field builders from `src/infrastructure/config/fields.ts`.
- **Slice sources:**
  - `src/infrastructure/adapters/config.ts` supplies the mail, queue, redis, image, outbound and antibot slices.
  - `src/infrastructure/http/config.ts` supplies the site, rate-limit, upload, cache, idempotency and SSE slices.
  - `src/infrastructure/http/middlewares/rate-limit.ts` supplies `INFRASTRUCTURE_RATE_LIMITS`.
  - The runtime, security, persistence, i18n and observability config modules, and the kernel config modules, supply the remaining slices.
- **Probes:** `src/infrastructure/adapters/antibot-providers/index.ts` and `src/infrastructure/adapters/mail-transports.ts` supply the provider probes. They are listed here because their registries import their own config.
- **Time:** `src/domain-primitives/time.ts` provides `MINUTE_MS` for the request-timeout default.
- **security.txt:** `src/app/security-txt.ts` defines the `SecurityTxtSettings` type that `securityTxtSettings()` returns. The security.txt builders consume it, and `src/app/security.ts` and `src/app/system-routes.ts` sit in the same app layer.
- **Boot paths:** the `registerModules` flow in `src/app.ts` reads `APP_CONFIG_SLICES` and adds each manifest's own slices. `scripts/run-script.ts` calls `assertProcessConfig` via `runScript`. `scripts/setup/required-keys.ts` and `src/app/worker-process.ts` are related through the dependency graph.
- **Modules:** `enabledModules` (from `../modules`) and `moduleConfigSlices` (from `@kernel/module-config`) supply the per-module slices.

## Notes
- `assertProcessConfig` is meant for entry points that never go through `createApp()`, such as ops scripts. App boot validates through `registerModules` instead.
- The probe slices are in the list to catch invalid provider names at boot, because the valid names live in registries that import their own config.
- Slice order in `APP_CONFIG_SLICES` is fixed, and `allConfigSlices` appends module slices after it.
