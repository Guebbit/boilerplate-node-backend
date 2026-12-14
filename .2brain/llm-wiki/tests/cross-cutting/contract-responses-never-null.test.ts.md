---
source: tests/cross-cutting/contract-responses-never-null.test.ts
source_sha256: 010885c36f3c51fabfd5d28d0bd18378f4340fc93b58909d346e386359aaf90e
context_sha256: 8909c440ad2a5856a0d0e54e36702abef3a60f2f25fa7871b74b9c6b4d52256d
generated_at: 2026-12-14T08:28:11.614971+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-responses-never-null.test.ts

## Purpose
A cross-cutting test asserting that no response schema in the bundled API contract admits `null`. It enforces the read side of the empty-value rule: `null` is a write-only verb ("clear this", PUT/PATCH request bodies), while responses express "no value" by omitting the key. Request bodies are not checked.

## Key elements
- `Node` – type alias for anything the walk can encounter (object, array, scalar, null, undefined).
- `resolveRef(root, ref)` – resolves a same-document JSON pointer `$ref` (strips the leading `#/`, decodes `~1` and `~0`) by walking from the root.
- `admitsNull(node)` – true if a schema's `type` is `'null'` or includes `'null'` in a type list.
- `nullableSchemas(root, node, at, seen)` – recursively collects paths of every schema under `node` that admits null. It descends into arrays and object entries, follows each `$ref` only once (the `seen` set also guards against self-referential schemas), and returns paths as strings.
- `nullableInResponses()` – reads the spec, iterates every path and method, and for each operation with a `responses` key collects nullable locations (labelled `"<method> <pathName>"`). The `seen` set is shared across the whole spec, so each `$ref` is reported at most once.
- The `describe`/`it` block expects `nullableInResponses()` to equal `[]`, so a failure lists the offending paths.

## Relationships
- Imports `readSpec` from `@tests/spec-walk` (`tests/support/spec-walk.ts`) to load the bundled contract document.

## Notes
- Only static schemas are judged. Free-form schemas (`additionalProperties: true`) can't be checked from the contract alone; the header comment says they are covered by a separate check that walks real response bodies.
- Because `$ref`s are followed once globally, a nullable shared schema is reported only at the first place it is reached, not at every operation that uses it.
- Only the single `$ref` form of a local JSON pointer is supported.
