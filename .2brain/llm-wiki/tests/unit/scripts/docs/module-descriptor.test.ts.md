---
source: tests/unit/scripts/docs/module-descriptor.test.ts
source_sha256: 890da0d477fd8c6e11171e92380adcd9f09398f2694bc7e23f8c0ef0d7165a13
context_sha256: fe85df010c54de3c601ef3aa494dac681ac7a2e77400ca05d06f1ff600de212d
generated_at: 2026-12-14T14:11:01.790475+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/module-descriptor.test.ts

## Purpose
Unit tests for the module descriptor schema in `scripts/docs/module-descriptor.ts`. They pin down which descriptors are valid, particularly the rule that every module carries exactly one tier tag, so the core/shop boundary can always tell which side a module is on.

## Key elements
- `MINIMAL`: the smallest accepted descriptor (`summary`, `subdomain`, `dependsOn`, `tags` with one tier tag). Other tests spread it and override one field.
- `moduleDescriptorSchema` tests:
  - The minimal descriptor parses unchanged, with the optional declarations absent.
  - `summary` is required, since the docs list is generated from it.
  - Free-form tags are allowed beside the tier tag, and a non-string tag is rejected.
  - `tier:empty`, `tier:core` and `tier:shop` are each accepted as the single tier.
  - Rejected tag sets: no tier tag, two different tier tags, the same tier twice, an unknown tier (`tier:warm`), and an empty tag list.
  - An unknown top-level key is rejected, so typos are not silently ignored.
- `tierOf` test: `tierOf({ tags: ['money', 'tier:shop'] })` returns `'shop'`.

## Relationships
Imports `moduleDescriptorSchema` and `tierOf` from `scripts/docs/module-descriptor.ts`, the only code under test.

## Notes
- The header comment says the `docs/…` strings in this file are checker inputs, not citations. This marks the file as a fixture for the repo's citation checker.
- The tier tag is validated as part of `tags`, not as a separate field.
