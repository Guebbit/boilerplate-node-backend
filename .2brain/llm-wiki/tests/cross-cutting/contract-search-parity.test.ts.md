---
source: tests/cross-cutting/contract-search-parity.test.ts
source_sha256: 732fb7f2c3c89a44358bbe0ea094021abbcb58dcd6a13124276dac3efe9774d8
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:55:34.068081+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-search-parity.test.ts

## Purpose
A contract test over the bundled `openapi.yaml`. Some resources expose the same filters twice: as `GET /<resource>` query parameters and as a `POST /<resource>/search` body, tied together by the `x-alias-of` extension. The test checks that the two spellings accept the same filters with the same validation constraints, and that aliased operations return the same success status and schema. It exists because the two spellings had drifted. For example, `GET /tasks` declared `status` as a bare string, while `POST /tasks/search` declared a four-value enum.

## Key elements
- `spec`: the parsed `openapi.yaml`, read from two directories up from the test file.
- `resolve(node)`: follows local `#/...` `$ref` pointers recursively inside `spec`. It does no I/O.
- `constraints(schema)`: serializes only the validation-relevant keywords to a string: `type`, `format`, `enum`, `minimum`, `maximum`, `minLength`, `maxLength` and `pattern`. It returns `'ABSENT'` when the schema is undefined. `description` and `default` are deliberately excluded. Comparing strings means a failure prints both sides.
- `searchPairs`: discovered from the spec, not hard-coded. It holds every `POST …/search` path whose `x-alias-of` operationId maps to a list route.
- `aliases`: every operation that carries `x-alias-of`, each paired with its canonical operation.
- `successShape(operation)`: the first 2xx status plus its `application/json` schema, as one string. It returns `'NO 2xx'` if there is no 2xx response.
- Describe `a search accepts the same filters in both spellings`:
  - `found every search pair` compares the discovered search routes with the expected `/notes/search` and `/users/search`. Only modules for which `isDeployed` returns true are expected.
  - `it.each(searchPairs)` compares the GET query parameters with the POST body properties. It reports every name whose constraints differ, or that is missing on one side.
- Describe `an alias answers like its canonical`:
  - `found the aliases` expects more than 2 aliases.
  - `every x-alias-of names an operation that exists`.
  - `both spellings return the same success status and schema`.

## Relationships
- `tests/support/paths.ts`: imported through the `@tests/paths` alias for `isDeployed(module)`. The test uses it to decide which search routes it expects to find.

## Notes
- The "found" tests guard against vacuous passes. If discovery broke, for example a route-matching change, the per-pair checks would run on an empty list and pass silently.
- The `owners` list of `[module, prefix]` pairs is kept as pairs so a module whose collection path differs from its name can say so.
- Comparison is strict on validation shape only. Prose and defaults are intentionally allowed to differ. The comment on `default` says `normalizePagination` owns the defaults.
- A new search pair is covered automatically. However, the `owners` expectation in `found every search pair` must be updated by hand.
- The hard-delete alias pairs get only the existence and success-shape checks. The filter comparison applies to the search pairs.
