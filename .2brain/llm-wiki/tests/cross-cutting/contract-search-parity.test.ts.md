---
source: tests/cross-cutting/contract-search-parity.test.ts
source_sha256: 7a5fb99c19657bb5bedfc6fe898f687bad9f188c41e3113173a61625b9cadbdc
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:28:36.363901+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-search-parity.test.ts

## Purpose
A Jest contract test over the bundled `openapi.yaml`. Some resources expose the same filters twice: `GET /<resource>?...` and `POST /<resource>/search {...}`, linked by `x-alias-of`. The test checks that the two spellings *ask* alike (same validation constraints per filter) and *answer* alike (same success status and schema), so a constraint added to only one spelling is caught. It was written after drift such as `GET /tasks` declaring `status` as a bare string while `POST /tasks/search` declared an enum.

## Key elements
- `spec`: the parsed `openapi.yaml` bundle, read from `src/modules/site/openapi.yaml`.
- `resolve(node)`: follows local `#/...` `$ref` pointers within `spec`, recursively. It does no I/O because the bundle inlines all components.
- `constraints(schema)`: serializes only validation-relevant keywords (`type`, `format`, `enum`, `minimum`, `maximum`, `minLength`, `maxLength`, `pattern`) to a string, or `'ABSENT'` if the schema is missing. It deliberately ignores `description` and `default`.
- `searchPairs`: auto-discovered pairs where a `POST …/search` operation has an `x-alias-of` that maps to a list route. Each entry has `searchRoute`, `listRoute` and `post`.
- `aliases`: every operation with `x-alias-of`, including non-search ones such as hard-delete pairs, together with its canonical operation.
- `successShape(operation)`: the first 2xx status plus its `application/json` schema, as a comparable string (`'NO 2xx'` if none).
- Describe `a search accepts the same filters in both spellings`:
  - `found every search pair`: guards against vacuous runs by checking the discovered `/<prefix>/search` routes equal the expected list. The list is built from the `notes` and `users` owners, filtered by `isDeployed`.
  - `it.each(searchPairs)`: compares query parameters of the GET against properties of the POST JSON body, name by name, and expects no divergences.
- Describe `an alias answers like its canonical`: checks that aliases were found, that every `x-alias-of` target exists, and that both spellings return the same success shape.

## Relationships
- `tests/support/paths.ts`: imported as `@tests/paths` for `isDeployed(module)`. It limits the expected search routes to modules actually deployed.

## Notes
- Pairs are discovered by walking the spec, so new pairs are covered automatically. The `found every search pair` check exists so a broken discovery doesn't make the other cases pass trivially.
- The `owners` list in `found every search pair` is hardcoded. A new module with a search route must be added there, or that test will fail.
- Divergence output is a list of `name: query … vs body …` strings, so a failure shows both sides.
- A filter present on only one side counts as divergent, because the missing side is `'ABSENT'`.
