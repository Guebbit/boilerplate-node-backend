---
source: tests/integration/create-app-env.test.ts
source_sha256: cdc07d9b6cd72c8b98eef4fff37f3c3c7ca3ab2bf9d4c3555fdb4fdadea5c07f
context_sha256: d91c5f91ad67cc63ade753c927badec01955c4647d18dc7860d0a1155b2b086e
generated_at: 2026-12-14T13:07:30.515196+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/create-app-env.test.ts

## Purpose
Integration tests for the `env` option of `createApp`. They check that an environment passed in as an argument, rather than set on `process.env`, is what the app's config reads. They also check that it goes through the real boot-time validation and that `process.env` is never modified.

## Key elements
- **`describe('createApp({ env })')`** holds four tests:
  - **Injected value is read:** `createApp({ env: { NODE_JSON_BODY_LIMIT: '7kb' } })` makes `appConfig().NODE_JSON_BODY_LIMIT` return `'7kb'`.
  - **`process.env` untouched:** after injecting `NODE_JSON_BODY_LIMIT: '8kb'`, `process.env.NODE_JSON_BODY_LIMIT` is not `'8kb'`.
  - **Invalid value rejected:** an unparseable `NODE_HTTP_HEADERS_TIMEOUT_MS: 'soon'` makes `createApp` throw an error that mentions `NODE_HTTP_HEADERS_TIMEOUT_MS`.
  - **`undefined` unsets:** injecting `NODE_JSON_BODY_LIMIT: undefined` makes `appConfig().NODE_JSON_BODY_LIMIT` fall back to `'100kb'`.

## Relationships
- **`src/app.ts`** provides `createApp`, imported by relative path (`../../src/app`). It is the function under test.
- **`src/app/config.ts`** provides `appConfig`, imported through the `@app/config` alias. The tests read it after `createApp` to see which env values the app slice picked up.

## Notes
- The tests don't reset config or `process.env` between cases. Each test relies on `createApp` to replace the injected environment on every call.
- `100kb` is the default `NODE_JSON_BODY_LIMIT` that the "unset" test expects. The default itself is defined elsewhere, not in this file.
