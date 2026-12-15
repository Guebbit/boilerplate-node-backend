---
source: shared/cases/permission-model-version.cases.yaml
source_sha256: cf3a911e437ae52203c5770a6760d93fcf6aed9d612bfa1c7524b2dde25273f2
context_sha256: 7dd747f729f8c663e53a8b9b8205aff9a8d4b5d89bfc40566a070740dc16fc84
generated_at: 2026-12-14T10:19:01.718618+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/permission-model-version.cases.yaml

## Purpose
Shared test-case fixtures for computing the "permission-model version", a number a client uses to cache its permission rules. The version is the first 4 bytes of `sha256(sorted rule ids joined by "\n")`, read as a big-endian unsigned integer. Implementations (e.g. in different languages) can load these cases to check they produce identical versions.

## Key elements
- `cases` — top-level list; each entry has:
  - `name` — description of what the case checks.
  - `ids` — list of rule id strings (input).
  - `version` — expected unsigned 32-bit integer output.
- Covered scenarios:
  - Three ids (`read:Product`, `update:Product`, `read:User`) → `4161510200`.
  - The same set in a different order → the same `4161510200` (order-independence).
  - Empty set → `3820012610` (hash of the empty string).
  - Single id `a` → `3398926610` (no separator added).
  - Non-ASCII mix `ä`, `z`, `a` → `4167311475` (non-ASCII sorts after ASCII; hashed as UTF-8).

## Relationships
- `src/modules/access/openapi.yaml` is the only listed graph neighbor. The file content itself does not reference it, so no specific interaction is visible beyond the two being related in the dependency graph.

## Notes
- Sorting is by UTF-16 code unit (JavaScript's default). All ids in these cases are BMP text, where that order equals byte order, so other implementations may sort either way and still match.
- Ids outside the BMP are not covered, and the two sort orders could differ for them.
