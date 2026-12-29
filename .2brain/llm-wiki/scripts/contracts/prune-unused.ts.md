---
source: scripts/contracts/prune-unused.ts
source_sha256: f21d809637938da8be5fe9fb9967a3042c7498fa6b75a59364fde9444eb361ad
context_sha256: 9b73929727e3a96facdc5a95b3d80be3f0ad5d726855d25566642d4745ac1921
generated_at: 2026-12-29T05:05:33.199723+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/prune-unused.ts

## Purpose
Final step on the bundled OpenAPI document: removes every component nothing reaches and every tag no operation uses. It exists because deleting a module can leave shared components (a parameter or response only its routes used) orphaned in the root, which would make the published contract describe things the deployment no longer has.

## Key elements
- `pruneUnused` (exported, typed as `Step`): mutates the document in place.
  - Runs `reachable` to collect findings.
  - Deletes each component that isn't used. Security schemes are kept if a `security` requirement names them. All other components are kept if their `#/components/<kind>/<name>` pointer was referenced.
  - Filters `document.tags` down to tags an operation uses.
  - Filters each `x-tagGroups` group's `tags` the same way, then drops groups left empty.
- `reachable`: collects references from everything outside `components`, then follows them transitively through the components they reach, using a queue.
- `collect`: generic JSON walk that records `$ref` values starting with `#/components/`, scheme names from `security` arrays, and string items under a `tags` key.
- `collectSchemes`: adds the keys of each `security` requirement object to the scheme set.
- `Findings`: the `refs`, `schemes` and `tags` sets that the walk fills.
- `pointerOf`, `COMPONENT_PREFIX`, `ComponentMap`: pointer-building helper, the `#/components/` prefix constant, and a plain-record view of the components.

## Relationships
- `./openapi-document` provides the `OpenApiDocument` and `Step` types. `pruneUnused` is a `Step` in the bundling pipeline.
- `src/infrastructure/object-guards` provides `isPlainObject`, used by the walk.
- `./openapi-bundle` is a graph neighbor. The header says this step runs last on the bundled document, after the steps that add references (`ETag`, `IfMatchHeader`, `PreconditionFailed`, the 413 and 415 responses).
- `tests/unit/scripts/contracts/prune-unused.test.ts` is its unit test.
- The header points to `docs/build/contract-fragmentation.md#the-flow` for the wider flow.

## Notes
- Ordering matters. `redocly bundle --remove-unused-components` is deliberately not used because it runs too early and would delete components that later steps need.
- Reachability is judged by `$ref`, not by name.
- The walk skips `x-tagGroups` so that the families listing tags don't keep every tag alive.
- Tags count as used only when they appear as strings in a `tags` array. This covers an operation's `tags` and also any other `tags` array outside `components`. The top-level `tags` definitions are an array of objects, so they are not counted.
- The queue loop diffs `found.refs` before and after each `collect` call to find newly discovered pointers.
- The `ComponentMap` cast is only a type narrowing, not a conversion.
- Pruning is mutating: it uses `Reflect.deleteProperty` on component entries and reassigns `tags` and `x-tagGroups`.
