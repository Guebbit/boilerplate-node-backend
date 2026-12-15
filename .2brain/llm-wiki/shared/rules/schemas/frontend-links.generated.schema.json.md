---
source: shared/rules/schemas/frontend-links.generated.schema.json
source_sha256: a4f49328be0998e539882605e7e0a618838fe5d6b53678e4d6683347caf986d2
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T10:24:05.453576+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/schemas/frontend-links.generated.schema.json

## Purpose
A JSON Schema (draft 2020-12) describing the shape of a generated frontend-links data file. The `.generated` name suggests it is produced by tooling rather than edited by hand. It validates three top-level collections: named links, staff pages, and static pages.

## Key elements
- `links`: object mapping string keys to non-empty string values (`minLength: 1`).
- `staffPages`: object mapping string keys to non-empty string values (`minLength: 1`).
- `staticPages`: array of strings, with no minimum length on items.
- `required`: `links`, `staffPages` and `staticPages` must all be present.
- `additionalProperties: false`: no other top-level keys are allowed.

## Relationships
No graph neighbors. The schema doesn't reference other files, and nothing in its content shows what consumes or generates it.

## Notes
- Empty-string values are rejected in `links` and `staffPages`, but empty strings are allowed in `staticPages` entries.
- The schema doesn't say what the keys or values mean (for example, whether values are URLs or paths). It only enforces that they are strings.
- If the file is generated, edit the generator instead of this file, or your changes will be overwritten. The generator isn't identified in the content.
