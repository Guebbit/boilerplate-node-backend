---
source: src/modules/webhooks/tests/unit/module.test.ts
source_sha256: d20493954c52460613404d232f2fbc90cd078d58ddae5a565f24ef313317977d
context_sha256: 955cf1d6f5ebcd2e8a9e8ae4ea296e0006b77d99c785684cbb1ff624499faa3d
generated_at: 2026-12-14T12:44:54.880241+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/unit/module.test.ts

## Purpose
Unit tests for the webhooks module's boot-time configuration gate and its registration warning. The gate requires `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`. The tests run it through `assertModuleConfig` rather than asserting on the manifest data, so they also cover the manifest wiring that makes the check run.

## Key elements
- `TOUCHED`: the environment variables this file clears before each case and restores after the file (`NODE_ENV`, `NODE_URL`, `NODE_CORS_ORIGIN`, `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`, `NODE_RABBITMQ_URL`, `NODE_RABBITMQ_PORT`). It is passed to `withoutEnvironmentInThisFile`.
- `configure()`: sets up a valid deployment (`NODE_ENV=development`, `NODE_URL=https://api.example.com/`, and a key of `'ab'.repeat(32)`). Each case then breaks one thing.
- `describe('the secret-ring encryption key')`: four cases.
  - Boot is refused when the key is unset.
  - Boot is refused when the key is still the shipped placeholder, `your-webhook-secret-encryption-key-here`.
  - Boot is refused for a key that is long enough in characters but is not 32 bytes of hex or base64.
  - A valid key is accepted.
  
  The refusals expect an error matching `/NODE_WEBHOOK_SECRET_ENCRYPTION_KEY/`.
- `describe('the boot warning')`: calls `webhooksModule.onRegistered([])` with `logger.warn` spied on.
  - With `NODE_RABBITMQ_URL` and `NODE_RABBITMQ_PORT` unset, it expects a warn call whose `message` contains `no message broker`. The case title says this means deliveries wait for the sweep.
  - With `NODE_RABBITMQ_URL` set, it expects no warning.

## Relationships
- `src/modules/webhooks/module.ts`: the default export `webhooksModule` is the subject. The tests use it in `assertModuleConfig([webhooksModule], [])` and call its `onRegistered`.
- `src/kernel/module-config.ts`: supplies `assertModuleConfig`, which runs the config checks.
- `tests/support/environment.ts` (imported as `@tests/environment`): supplies `withoutEnvironmentInThisFile` and `setEnvironment` for isolating and setting env vars.
- `src/infrastructure/adapters/logger.ts`: supplies the `logger` whose `warn` is mocked and asserted on.

## Notes
- The gate short-circuits when `NODE_ENV` is `test`, so `configure()` moves `NODE_ENV` to `development`. The header comment says a suite that left it alone would assert nothing.
- The boot-warning cases do not call `configure()`. They clear or set only the RabbitMQ variables.
- Each warning case calls `warn.mockRestore()` at the end of the test body, so a failed assertion would skip the restore.
