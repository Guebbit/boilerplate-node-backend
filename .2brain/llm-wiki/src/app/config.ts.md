---
source: src/app/config.ts
source_sha256: 267b8725c956642e1b695c225d5e9d08a1057f172e069bf0f63a1a6d11d8a599
context_sha256: 0c7dc4aebda5a1292570e9bcc8c6e1e8d99fa03f971e5ba48268c8315c34b10a
generated_at: 2026-12-14T07:35:52.539024+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/config.ts

## Purpose
Defines the app tier's own configuration (HTTP server bounds, trust-proxy hops, security.txt fields) and holds the single list of every configuration slice a process validates at boot. It lets a whole deployment environment be judged in one pass, whether the process starts via `createApp()` or via an ops script.

## Key elements
- `appConfig` – `defineConfig` slice named `app`. Its variables are:
  - `NODE_JSON_BODY_LIMIT` (default `100kb`)
  - `NODE_HTTP_HEADERS_TIMEOUT_MS` (default 15000, min 1)
  - `NODE_HTTP_REQUEST_TIMEOUT_MS` (default 2 minutes, min 1)
  - `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS` (default 5000, min 1)
  - `NODE_TRUST_PROXY_HOPS` (default 0, min 0)
  - `NODE_SECURITY_CONTACT`, `NODE_SECURITY_EXPIRES`, `NODE_SECURITY_POLICY_URL` (text, no default)
- `infrastructureRateLimits` (module-private) – a rate-limit budget slice named `infrastructure-rate-limits`, built from `INFRASTRUCTURE_RATE_LIMITS`.
- `securityTxtSettings()` – returns `appConfig()` merged with `NODE_URL` from `siteConfig()`. This is the input for the security.txt builders.
- `APP_CONFIG_SLICES` – every infrastructure, kernel and app slice that no module owns. Each accessor is mapped to its `.slice`. It includes:
  - the provider probes `mailTransportProbe`, `humanChallengeProviderProbe` and `analyticsProviderProbe`
  - the kernel slices `reauthConfig` and `outboxConfig`
  - `appConfig` itself
- `allConfigSlices(appModules)` – `APP_CONFIG_SLICES` followed by `moduleConfigSlices(appModules)`.
- `assertProcessConfig()` – calls `assertConfig(allConfigSlices(enabledModules))`. It throws `ConfigError` on a bad environment.

## Relationships
- `@infrastructure/config/define` and `fields` supply `defineConfig`, `assertConfig`, `ConfigSlice`, `int` and `text`.
- `@infrastructure/adapters/config` supplies the mail, queue, redis, image, outbound and antibot slices.
- `@infrastructure/http/config` supplies the site, rate-limit, upload, response-cache, idempotency and SSE slices.
- `@infrastructure/http/middlewares/rate-limit` supplies `INFRASTRUCTURE_RATE_LIMITS`.
- `src/infrastructure/adapters/antibot-providers/index.ts` and `mail-transports.ts` export the probes. A probe refuses a mistyped provider name at boot instead of on the first request.
- `src/app/security-txt.ts` defines `SecurityTxtSettings`, which `securityTxtSettings()` returns. The security-txt, security and system-routes files in `src/app/` are the likely consumers of the contact fields.
- `src/domain-primitives/time.ts` supplies `MINUTE_MS`.
- `scripts/run-script.ts` consumes this config; its `runScript` runs `assertProcessConfig`, per the file's docs. `scripts/setup/required-keys.ts` is a graph neighbor.
- `src/app.ts` and `src/app/worker-process.ts` are graph neighbors. Per the docs, `registerModules` reads `APP_CONFIG_SLICES` at app boot.
- Module slices come from `@kernel/module-config` and the enabled-module list in `../modules`.

## Notes
- Module-owned slices are not listed here. They are added through each manifest's `AppModule.config`, via `allConfigSlices`.
- A new infrastructure or kernel config slice must be added to `APP_CONFIG_SLICES` to be validated at boot.
- `assertProcessConfig` is for entry points that bypass `createApp()`. The app boot path validates through `registerModules`.
