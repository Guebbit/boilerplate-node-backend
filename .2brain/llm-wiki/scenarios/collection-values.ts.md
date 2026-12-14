---
source: scenarios/collection-values.ts
source_sha256: 22ccfa8e45dd7594b7e8194be4f1006140d6ee2dc2ede86234ffe53581ecf55c
context_sha256: a23a45ca73587dd65fffeafc114c57365d51e4eb04a0cfd8ff7c790f05b692cd
generated_at: 2026-12-14T07:02:34.825509+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/collection-values.ts

## Purpose

Defines the `CollectionValues` interface: the shape of one module's contribution to the example values used in the generated API client collections. Each module can supply request values that only it knows, and those values live beside the module's other fixtures instead of in a central list.

## Key elements

- **`CollectionValues`** (exported interface), with three optional fields:
  - `byProperty`: a map from property name to a `string | number | boolean` value. The value is used wherever a generated body or query carries that property.
  - `tokens`: a map from `{{token}}` names to the strings they resolve to. Probes may use these tokens.
  - `pathParam(name, template)`: returns a value for a path parameter, given the parameter's name and the path template it appears in. It returns `undefined` when the module has no opinion.

## Relationships

- `scripts/contracts/client-collections-bundle.ts` is the consumer. Per the module doc, the bundler scans `scenarios/values/<module>.ts` and merges whatever each file exports as `collectionValues`.
- Nothing central names the individual modules.

## Notes

- This file contains only the type. The values themselves are exported as `collectionValues` from each `scenarios/values/<module>.ts` file.
- All fields are optional and read-only, so a module only declares what it knows.
