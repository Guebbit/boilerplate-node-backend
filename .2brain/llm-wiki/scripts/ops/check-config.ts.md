---
source: scripts/ops/check-config.ts
source_sha256: ec1c5cb78ac0bceb6db7b4a8717bb5efd60c72b8543d2524c032ce29c66add2b
context_sha256: 53e075686c02dc38adb18eff3b851115b8e007e81cf9f741272154c1432aa11d
generated_at: 2026-12-14T10:10:58.322896+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/check-config.ts

## Purpose
A tiny CLI entry point (`npm run tool -- config:check`) that validates the environment configuration and exits. It opens no connections and does no work. It exists because the `cron` healthcheck only detects that supercronic is alive, so a broken `.env` would look like a healthy container whose every job fails. Run before supercronic, it makes the container fail to start instead.

## Key elements
- **Side-effect import `@infrastructure/config/dotenv`**: loads and checks the environment configuration as the module loads.
- **`runScript(undefined, () => Promise.resolve(), () => Promise.resolve())`**: the only call. The first argument is `undefined` because this is not a scheduled job, so there is no outcome to record. The second and third arguments are no-op callbacks, since nothing is opened and nothing needs closing.
- The call is prefixed with `void`, and a lint-disable comment covers the floating promise.

## Relationships
- **`scripts/run-script.ts`**: provides `runScript`, the wrapper that this file calls with `undefined` and two no-op callbacks.
- **`src/infrastructure/config/dotenv.ts`**: imported for its side effects to load the environment.

## Notes
- The `void` and eslint-disable are safe because `runScript` never rejects; per the file's comment, failure is reported via `process.exitCode`.
- Documented in `docs/operate/health-checks.md#liveness-and-readiness`.
