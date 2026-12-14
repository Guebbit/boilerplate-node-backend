---
source: tests/integration/create-app-env.test.ts
source_sha256: cdc07d9b6cd72c8b98eef4fff37f3c3c7ca3ab2bf9d4c3555fdb4fdadea5c07f
context_sha256: d91c5f91ad67cc63ade753c927badec01955c4647d18dc7860d0a1155b2b086e
generated_at: 2026-12-14T08:36:49.537227+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/create-app-env.test.ts

## Purpose
Integration tests for the `env` option of `createApp`. They verify that an environment object passed to `createApp({ env })` is what the config slices read, that it passes through the real boot validation, and that `process.env` is never modified.

## Key elements
- **`describe('createApp({ env })')`**: the only suite, with four tests:
  - **Injected value is read**: `createApp({ env: { NODE_JSON_BODY_LIMIT: '7kb' } })` makes `appConfig().NODE_JSON_BODY_LIMIT` return `'7kb'`.
  - **`process.env` untouched**: after injecting `'8kb'`, `process.env.NODE_JSON_BODY_LIMIT` is not `'8kb'`.
  - **Invalid value rejected**: an unparseable `NODE_HTTP_HEADERS_TIMEOUT_MS: 'soon'` makes `createApp` throw an error that mentions the variable name.
  - **`undefined` unsets**: injecting `NODE_JSON_BODY_LIMIT: undefined` makes `appConfig().NODE_JSON_BODY_LIMIT` fall back to the default `'100kb'`.

## Relationships
- **`src/app.ts`**: provides `createApp`, the function under test, imported by relative path.
- **`src/app/config.ts`**: provides `appConfig()`, imported through the `@app/config` alias. The tests use it to read back the values `createApp` made visible to the config slice.

## Notes
- The tests call `createApp` repeatedly and read the result from `appConfig()`. They do not reset state between tests. Each test injects its own value, so a test can depend on the config state `createApp` left behind.
- The "unsets" test relies on `100kb` being the default for `NODE_JSON_BODY_LIMIT`. If that default changes, the test must be updated.
- The "leaves process.env alone" assertion is `not.toBe('8kb')`, not a check that the variable is absent. It passes whatever value, if any, the real environment holds.
