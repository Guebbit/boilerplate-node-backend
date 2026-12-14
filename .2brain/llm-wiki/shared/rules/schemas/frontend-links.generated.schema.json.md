---
source: shared/rules/schemas/frontend-links.generated.schema.json
source_sha256: a4f49328be0998e539882605e7e0a618838fe5d6b53678e4d6683347caf986d2
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T07:34:05.004466+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/schemas/frontend-links.generated.schema.json

## Purpose
A JSON Schema (draft 2020-12) describing the shape of a generated frontend-links data file. It defines the structure of a document holding named links, staff pages, and static pages. The `.generated` name suggests it is produced by tooling rather than edited by hand, but the file itself does not say so.

## Key elements
- **Root object**: requires `links`, `staffPages`, and `staticPages`. `additionalProperties: false` rejects any other top-level key.
- **`links`**: an object mapping string keys to non-empty strings (`minLength: 1`).
- **`staffPages`**: an object mapping string keys to non-empty strings (`minLength: 1`).
- **`staticPages`**: an array of strings. There is no `minLength` or uniqueness constraint on items.

## Relationships
No graph neighbors. Nothing in the provided dependency graph references this schema or is referenced by it.

## Notes
- The schema does not say what the strings represent (for example paths or URLs). It only enforces that they are strings, and non-empty in `links` and `staffPages`.
- Empty maps and an empty `staticPages` array are valid.
- Unlike the two maps, `staticPages` entries may be empty strings.
