---
source: tests/unit/infrastructure/adapters/antibot-providers/index.test.ts
source_sha256: 35467e13ad7530fe70b3c556008b5205f0f2dbb48d7e15d9d1971aefa4af400d
context_sha256: 1fe3c56e8b811593d66e11e77d4b927a3e6ccc16ac4d2ff5d7e8db810b91dd8e
generated_at: 2026-12-14T08:56:22.627296+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot-providers/index.test.ts

## Purpose
Unit tests for the selection rules of the anti-bot provider port. They verify that the human-challenge provider defaults to `none`, that a configured name selects the matching implementation, and that an unknown name throws instead of silently falling back. The throw is what keeps a misconfigured deployment from quietly disabling the challenge rung.

## Key elements
- `describe('resolveHumanChallengeProvider')` has three cases:
  - **Default:** with `NODE_ANTIBOT_PROVIDER` undefined, the provider's `name` is `'none'` and `isHumanChallengeEnabled()` is `false`.
  - **Named provider:** with `NODE_ANTIBOT_PROVIDER='turnstile'`, the provider's `name` is `'turnstile'` and `isHumanChallengeEnabled()` is `true`.
  - **Unknown name:** with `'recaptcha'`, resolving throws an error containing `Unknown NODE_ANTIBOT_PROVIDER`.
- `describe('the `none` provider')` checks the no-op behaviour:
  - `publicParameters('/antibot/challenge')` returns `{}`.
  - `verify('anything')` resolves to `'ok'`.

## Relationships
- Imports `resolveHumanChallengeProvider` and `isHumanChallengeEnabled` from `src/infrastructure/adapters/antibot-providers/index.ts` (the module under test, imported via the `@infrastructure/adapters/antibot-providers` alias).
- Imports `setEnvironment` via the `@tests/environment` alias, which corresponds to `tests/support/environment.ts`. Each case uses it to set or unset `NODE_ANTIBOT_PROVIDER`.

## Notes
- Every case sets `NODE_ANTIBOT_PROVIDER` itself through `setEnvironment`, including `undefined` for the default case.
- A leftover comment says the environment is "saved so the provider each case selects is restored for every other suite". No save or restore code appears in this file, so it presumably happens in `setEnvironment` or in shared test setup. This is not verifiable from the file alone.
- The error assertion matches only a message substring (`Unknown NODE_ANTIBOT_PROVIDER`), not an error type.
