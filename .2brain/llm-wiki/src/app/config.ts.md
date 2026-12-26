---
source: src/app/config.ts
source_sha256: 267b8725c956642e1b695c225d5e9d08a1057f172e069bf0f63a1a6d11d8a599
context_sha256: 0c7dc4aebda5a1292570e9bcc8c6e1e8d99fa03f971e5ba48268c8315c34b10a
generated_at: 2026-12-24T23:40:00.475477+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/config.ts

## Purpose
Defines the app tier's own configuration (HTTP server bounds, trust-proxy hop count, and the contact fields served at `/.well-known/security.txt`) and assembles the single list of every config slice a process validates at boot. Infrastructure, kernel, and app slices are judged together in one pass. Module slices come from each module manifest.

## Key elements
- `appConfig`: a `defineConfig` slice named `app` with these variables:
  - `NODE_JSON_BODY_LIMIT` (default `100kb`).
  - `NODE_HTTP_HEADERS_TIMEOUT_MS` (default 15000, min 1).
  - `NODE_HTTP_REQUEST_TIMEOUT_MS` (default 2 minutes, min 1).
  - `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS` (default 5000, min 1).
  - `NODE_TRUST_PROXY_HOPS` (default 0, min 0).
  - `NODE_SECURITY_CONTACT`, `NODE_SECURITY_EXPIRES` and `NODE_SECURITY_POLICY_URL`, all plain text.
- `infrastructureRateLimits` (module-private): a `rateLimitBudgetConfig` slice named `infrastructure-rate-limits`, built from `INFRASTRUCTURE_RATE_LIMITS`. It holds the budgets that no single module owns.
- `securityTxtSettings()`: returns the parsed `appConfig()` values plus `NODE_URL` from `siteConfig()`, typed as `SecurityTxtSettings`.
- `APP_CONFIG_SLICES`: the infrastructure, kernel, and app slices, each mapped to its `.slice`. It includes the runtime, database, mail, queue, Redis, image, outbound, antibot, site, rate-limit, upload, cache, idempotency, SSE, locale, persistence, analytics, reauth, and outbox configs. It also includes three provider probes: mail transport, human-challenge provider, and analytics provider.
- `allConfigSlices(appModules)`: `APP_CONFIG_SLICES` followed by `moduleConfigSlices(appModules)`.
- `assertProcessConfig()`: runs `assertConfig` over `allConfigSlices(enabledModules)`. It throws `ConfigError` on a bad environment.

## Relationships
- **`@infrastructure/config/define` and `fields`**: provide `defineConfig`, `assertConfig`, `ConfigSlice`, and the `int`/`text` field builders.
- **`src/infrastructure/adapters/config.ts`**: supplies the mail, queue, Redis, image, outbound, and antibot slices.
- **`src/infrastructure/adapters/antibot-providers/index.ts` and `mail-transports.ts`**: supply `humanChallengeProviderProbe` and `mailTransportProbe`.
- **`src/infrastructure/http/config.ts`**: supplies the site, rate-limit, upload, response-cache, idempotency, and SSE slices, plus `rateLimitBudgetConfig`.
- **`src/infrastructure/http/middlewares/rate-limit.ts`**: supplies `INFRASTRUCTURE_RATE_LIMITS`.
- **`src/domain-primitives/time.ts`**: supplies `MINUTE_MS` for the request timeout default.
- **`src/app/security-txt.ts`**: `securityTxtSettings()` returns its `SecurityTxtSettings` type. This file is therefore the source of the values the security-txt builders read.
- **`scripts/run-script.ts`**: calls `assertProcessConfig()` for ops scripts, which never go through `createApp()`.
- **`src/app.ts`**: per the source comments, `registerModules` reads `APP_CONFIG_SLICES` and adds each manifest's slices at app boot.
- **`scripts/setup/required-keys.ts`, `src/app/security.ts`, `src/app/system-routes.ts`, `src/app/worker-process.ts`**: graph neighbors. The file content doesn't show how they interact with it.

## Notes
- The provider probes exist because the valid provider names live in registries that import their own config. A typo in a selector is refused at boot, not on the first request.
- `APP_CONFIG_SLICES` is built by mapping accessors to `.slice`. Every new slice accessor must be added to that array, or boot won't validate it.
- `assertProcessConfig` uses the statically imported `enabledModules` from `../modules`.
