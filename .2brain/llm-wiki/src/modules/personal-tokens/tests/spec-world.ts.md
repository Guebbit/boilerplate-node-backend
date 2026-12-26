---
source: src/modules/personal-tokens/tests/spec-world.ts
source_sha256: 9eac036e8fce020382c7abb9400a102043ec307f809acf23093829d09d796355
context_sha256: 33b9e80b5b74dbb53d83dc28218f85ce7ee8d4226b972caa5a14304e2d524704
generated_at: 2026-12-25T00:31:34.813186+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/tests/spec-world.ts

## Purpose
Declares what the `personal-tokens` module contributes to the sweeps' shared "world". It supplies a live personal token owned by the account the sweep runs as. That token's id fills the `{id}` placeholder on the `/account/personal-tokens/` and `/personal-tokens/` routes.

## Key elements
- `specWorld` (exported const, typed `SpecWorldContribution`) is the module's single contribution, with these fields:
  - `key: 'personalTokenId'` is the name under which the seeded value is stored in the world.
  - `seed(owner)` calls `personalTokenFor(owner.id, ['read:Locale'])` and resolves to the created token's `id`. The token has the `read:Locale` scope.
  - `pathPrefixes` is `[/^\/account\/personal-tokens\//, /^\/personal-tokens\//]`. These are the URL paths the contribution applies to.
  - `personalData: 'personalTokens'` is a tag naming the personal-data category involved.

## Relationships
- `./factories` provides `personalTokenFor`, which `seed` uses to create the token.
- `tests/support/spec-world.ts` is imported through the `@tests/spec-world` alias for the `SpecWorldContribution` type. This file is a contribution that follows that shape.

## Notes
- The file's header has a `@see` reference to the "what to clean up by hand" section of the module-removal docs. This suggests the file is one of the things to clean up when the module is removed.
- The meaning of `personalData` is not defined in this file. It is set to `'personalTokens'` and its use is defined elsewhere.
