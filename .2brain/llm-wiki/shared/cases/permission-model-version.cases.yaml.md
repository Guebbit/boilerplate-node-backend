---
source: shared/cases/permission-model-version.cases.yaml
source_sha256: cf3a911e437ae52203c5770a6760d93fcf6aed9d612bfa1c7524b2dde25273f2
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:10:41.878043+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/permission-model-version.cases.yaml

## Purpose
Shared test-case data for computing a "permission-model version": the number a client uses to key its cached permission rules. The version is the first 4 bytes of `sha256` over the sorted rule ids joined by `"\n"`, read as a big-endian unsigned integer. Keeping the expected values in a language-neutral YAML file lets multiple implementations ("twins") be checked against the same cases.

## Key elements
A top-level `cases` list. Each entry has:
- `name`: a description of the scenario.
- `ids`: the list of rule ids, such as `'read:Product'`.
- `version`: the expected unsigned 32-bit result.

The cases cover:
- Three ids (`read:Product`, `update:Product`, `read:User`) → `4161510200`.
- The same set in a different declared order → `4161510200`, so order does not matter.
- An empty set → `3820012610`, the hash of the empty string.
- A single id `'a'` → `3398926610`, where there is no separator to add.
- Non-ASCII ids `['ä', 'z', 'a']` → `4167311475`. `ä` sorts after the ASCII ids, and the ids are hashed as UTF-8.

## Relationships
No graph neighbors. The file is standalone data, and the dependency graph shows no code that references it.

## Notes
- Sorting is by UTF-16 code unit, which is JavaScript's default sort. For BMP-only text such as every id here, this gives the same order as byte order, so an implementation may sort either way and still match.
- The cases don't distinguish UTF-16 order from byte order for ids outside the BMP. A twin that needs that behavior has no test coverage here.
