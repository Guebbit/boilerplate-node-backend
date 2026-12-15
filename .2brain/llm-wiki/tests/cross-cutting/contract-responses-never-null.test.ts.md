---
source: tests/cross-cutting/contract-responses-never-null.test.ts
source_sha256: 0e8dae14c904ec5db9f93051906018ca47ba534722e5b719d709e4dc78078930
context_sha256: 8909c440ad2a5856a0d0e54e36702abef3a60f2f25fa7871b74b9c6b4d52256d
generated_at: 2026-12-14T12:55:11.254009+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-responses-never-null.test.ts

## Purpose
Guards the "read side" of the empty-value rule: no response schema in the bundled API contract may admit `null`. `null` is a write verb ("clear this", PUT/PATCH only), and a response expresses "no value" by omitting the key. Request bodies are deliberately excluded and keep their `'null'`.

## Key elements
- `Node`: type alias for anything the walk may encounter (object, array, or scalar).
- `resolveRef(root, ref)`: resolves a same-document JSON-pointer `$ref`, decoding `~1` and `~0`.
- `admitsNull(node)`: true if a schema has `type: 'null'` or lists `'null'` among its types.
- `nullableSchemas(root, node, at, seen)`: recursively collects the paths of every schema under `node` that admits `null`. It follows each `$ref` once, using the shared `seen` set, which also stops self-referential schemas from looping.
- `nullableInResponses()`: reads the spec and runs the walk over the `responses` of every operation under every path. It returns the nullable locations, labelled `"<method> <path>"`.
- Tests:
  - `admits null in no response schema`: `nullableInResponses()` must equal `[]`.
  - `still sees null in a request body, so the walk is not blind`: running the same walk on `components.schemas.UpdateUserByIdRequest` must find something. This is a sanity check on the walker.

## Relationships
- Imports `readSpec` from `@tests/spec-walk` (`tests/support/spec-walk.ts`) to load the bundled contract. Both tests start from the spec it returns.

## Notes
- The `seen` set is shared across the whole response walk, so each `$ref` is reported at most once, at its first encounter. A nullable shared schema therefore appears once, under its `$ref` path rather than at every use.
- The `$ref` handling assumes only local `#/...` pointers, as the bundle uses.
- Schemas that are free-form by design (`additionalProperties: true`) cannot be judged from the contract, so this test does not cover them. The file header says they are checked elsewhere, by walking real response bodies.
- The second test would fail if the walker stopped detecting `null`. That keeps the first test from passing vacuously.
