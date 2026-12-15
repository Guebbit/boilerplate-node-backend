---
source: tests/unit/infrastructure/adapters/antibot-providers/index.test.ts
source_sha256: 35467e13ad7530fe70b3c556008b5205f0f2dbb48d7e15d9d1971aefa4af400d
context_sha256: 1fe3c56e8b811593d66e11e77d4b927a3e6ccc16ac4d2ff5d7e8db810b91dd8e
generated_at: 2026-12-14T13:38:12.380223+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot-providers/index.test.ts

## Purpose
Unit tests for the selection rules of the antibot (human-challenge) provider port. They check that the provider defaults to a no-op `none`, that a configured name selects the matching implementation, and that an unknown name throws instead of silently falling back. This stops a misconfigured deployment from quietly disabling the challenge rung.

## Key elements
- **`describe('resolveHumanChallengeProvider')`**: three cases, all driven by `NODE_ANTIBOT_PROVIDER`:
  - Unset: the provider's `name` is `'none'` and `isHumanChallengeEnabled()` is `false`.
  - `'turnstile'`: the provider's `name` is `'turnstile'` and `isHumanChallengeEnabled()` is `true`.
  - `'recaptcha'` (not a known provider): resolving throws an error containing `Unknown NODE_ANTIBOT_PROVIDER`.
- **`describe('the `none` provider')`**: with the variable unset, `publicParameters('/antibot/challenge')` returns `{}`, and `verify('anything')` resolves to `'ok'`. So it passes every caller and publishes nothing to render.

## Relationships
- Imports `resolveHumanChallengeProvider` and `isHumanChallengeEnabled` from `@infrastructure/adapters/antibot-providers`, which resolves to `src/infrastructure/adapters/antibot-providers/index.ts`. That module is the code under test.
- Imports `setEnvironment` from `@tests/environment`, a test-support helper (`tests/support/environment.ts`). It sets `NODE_ANTIBOT_PROVIDER` for each case, and `undefined` clears it.

## Notes
- Every case sets the environment itself, so the tests don't depend on ambient state.
- A leftover comment says the selected provider is "saved so [it is] restored for every other suite". The file has no explicit save or restore code, so any restoration must come from `setEnvironment` or the test setup. That isn't visible here.
