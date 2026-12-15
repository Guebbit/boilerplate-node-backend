---
source: scenarios/collection-values.ts
source_sha256: 22ccfa8e45dd7594b7e8194be4f1006140d6ee2dc2ede86234ffe53581ecf55c
context_sha256: a23a45ca73587dd65fffeafc114c57365d51e4eb04a0cfd8ff7c790f05b692cd
generated_at: 2026-12-14T09:50:21.802056+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/collection-values.ts

## Purpose
Defines the `CollectionValues` interface: the shape of one module's contribution of example request values to the generated API client collections. Each module keeps its values beside its other fixtures in `scenarios/values/<module>.ts`, so they travel with the module and no central file has to name them.

## Key elements
- `CollectionValues` (exported interface). All fields are optional:
  - `byProperty`: a read-only map of property name to a `string | number | boolean`. The value is used wherever a generated body or query carries that property.
  - `tokens`: a read-only map of `{{token}}` names to the string each resolves to. Probes may use these names.
  - `pathParam(name, template)`: returns a value for a path parameter, given the parameter's name and the path template it appears in. Returns `undefined` when the module has no opinion.

## Relationships
- `scripts/contracts/client-collections-bundle.ts` is the consumer. Per the module doc, the bundler scans `scenarios/values/<module>.ts` and merges what each file exports as `collectionValues` into the example values for the generated client collections.

## Notes
- This file holds only the type. Modules supply their values by exporting a `collectionValues` object from their own `scenarios/values/<module>.ts`.
- Returning `undefined` from `pathParam` means "no opinion", not "empty value".
