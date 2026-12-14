---
source: tests/unit/scripts/docs/module-descriptor.test.ts
source_sha256: 890da0d477fd8c6e11171e92380adcd9f09398f2694bc7e23f8c0ef0d7165a13
context_sha256: fe85df010c54de3c601ef3aa494dac681ac7a2e77400ca05d06f1ff600de212d
generated_at: 2026-12-14T09:25:37.779913+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/module-descriptor.test.ts

## Purpose
Unit tests for the module descriptor schema in `scripts/docs/module-descriptor.ts`. They pin down which descriptor shapes are valid, especially the rule that every module declares exactly one tier tag.

## Key elements
- `MINIMAL`: the smallest valid descriptor (`summary`, `subdomain`, `dependsOn: []`, `tags: ['tier:core']`). Most tests spread it and vary one field.
- `moduleDescriptorSchema` tests:
  - The minimal descriptor parses and round-trips unchanged, so the optional declarations may be absent.
  - A missing `summary` is rejected, because the docs list is generated from it.
  - Free-form tags such as `'money'` are accepted beside the tier tag, and a non-string tag is rejected.
  - `tier:empty`, `tier:core` and `tier:shop` are each accepted as the single tier.
  - Rejected tag sets: no tier tag, two different tiers, the same tier twice, an unknown tier (`tier:warm`), and an empty `tags` array. The rule exists so the core/shop wall always knows a module's side.
  - Unknown keys are rejected, so a typo is not silently ignored.
- `tierOf` test: `tierOf({ tags: ['money', 'tier:shop'] })` returns `'shop'`.

## Relationships
Imports `moduleDescriptorSchema` and `tierOf` from `scripts/docs/module-descriptor.ts` and tests only those two exports.

## Notes
- The header comment says the `docs/…` strings in this file are checker inputs, not citations. It marks the file as a citation-checker fixture.
- Tests use `safeParse(...).success` for rejections and do not assert specific error messages.
