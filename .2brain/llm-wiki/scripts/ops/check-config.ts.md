---
source: scripts/ops/check-config.ts
source_sha256: ec1c5cb78ac0bceb6db7b4a8717bb5efd60c72b8543d2524c032ce29c66add2b
context_sha256: 53e075686c02dc38adb18eff3b851115b8e007e81cf9f741272154c1432aa11d
generated_at: 2026-12-14T07:21:53.380527+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/check-config.ts

## Purpose
A tiny ops script (`npm run tool -- config:check`) that validates the environment configuration and exits. It opens no connections and does no work. It exists because the `cron` container's healthcheck only sees that supercronic is alive, while each job judges configuration on its own. Without this check, a broken `.env` would look like a healthy container whose every job fails. Run before supercronic, it makes the container fail to start instead.

## Key elements
- **Side-effect import of `@infrastructure/config/dotenv`**: loads and judges the environment. This import is where the check happens.
- **`runScript(undefined, () => Promise.resolve(), () => Promise.resolve())`**: runs the script with no job outcome to record, a no-op body, and a no-op cleanup. It is called with `void`.

## Relationships
- **`src/infrastructure/config/dotenv.ts`**: imported first for its side effects. It is the only part that evaluates the configuration.
- **`scripts/run-script.ts`**: provides `runScript`, the shared wrapper this script calls. Per the inline comment in this file, `runScript` never rejects.

## Notes
- The first argument to `runScript` is `undefined` because this is not a scheduled job, so there is no outcome to record. There is nothing opened, so nothing to close.
- The `no-floating-promises` ESLint rule is disabled on the `void runScript(...)` call because `runScript` never rejects (failure is reported via `process.exitCode`, per the inline comment).
- Further documentation: `docs/operate/health-checks.md#liveness-and-readiness`.
