---
source: scripts/contracts/prune-unused.ts
source_sha256: f21d809637938da8be5fe9fb9967a3042c7498fa6b75a59364fde9444eb361ad
context_sha256: 9b73929727e3a96facdc5a95b3d80be3f0ad5d726855d25566642d4745ac1921
generated_at: 2026-12-29T05:52:10.144388+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/prune-unused.ts

## Purpose
The last step on the bundled OpenAPI document. It deletes every component nothing reaches and every tag no operation uses, so the published contract stops describing things a removed module used to provide. It runs last because earlier steps add references (`ETag`, `IfMatchHeader`, `PreconditionFailed`, the 413 and 415 responses). An earlier prune, such as `redocly bundle --remove-unused-components`, would delete components those steps still need.

## Key elements
- `pruneUnused` (exported, typed as `Step`): mutates the document in place.
  - Deletes unreachable entries from each `components` section.
  - Filters `document.tags` down to the tags that operations use.
  - Filters each `x-tagGroups` group's `tags` list to the used tags, then drops groups left with no tags.
- `reachable`: collects references from everything outside `components`, then follows references through the components they reach. It uses a work queue and finds each component's references with `collect`.
- `collect`: a generic recursive JSON walk that fills a `Findings` object.
  - It records `$ref` values starting with `#/components/`.
  - It records scheme names from `security` arrays.
  - It records string items in `tags` arrays.
  - It skips the `x-tagGroups` key, because that key lists tags without using them.
- `collectSchemes`: adds the keys of each `security` requirement object to `found.schemes`.
- `Findings`: the sets `refs`, `schemes` and `tags`.
- `pointerOf` and `COMPONENT_PREFIX`: build and recognise `#/components/<kind>/<name>` pointers.

## Relationships
- `./openapi-document` supplies the `OpenApiDocument` and `Step` types. `pruneUnused` has the `Step` signature, so it fits into the bundling pipeline that `openapi-bundle.ts` is related to.
- `src/infrastructure/object-guards` supplies `isPlainObject`, which `collect` and `collectSchemes` use to narrow nodes.
- `tests/unit/scripts/contracts/prune-unused.test.ts` is the unit test for this module.
- `docs/build/contract-fragmentation.md#the-flow` describes where this step sits in the flow.

## Notes
- Reachability decides what is kept, not names. Security schemes are the exception: they are kept only if a `security` requirement names them, not because of a `$ref`.
- Reachability starts from `document` minus `components`, so a component referenced only by other unreachable components is removed.
- Operation `tags` are counted anywhere under a `tags` key outside `x-tagGroups`. This includes the top-level `tags` array, where string items are only counted if they are plain strings. Top-level tag objects are not strings, so they do not count as usage.
- `components` is cast to a plain record map (`ComponentMap`) for the generic walk. This is a narrowing, not a conversion.
- Only `#/components/`-prefixed refs are followed. Other `$ref` targets are ignored.
