---
source: tests/support/spec-ids.ts
source_sha256: 9ce927acf0dd63d95d016aba62a79d16523221ce1be42901992fa40834799503
context_sha256: 429b64f309f078fe70700c358cdbe5b9fa82f51427c37e7ba30c33868497c202
generated_at: 2026-12-14T13:32:46.904597+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-ids.ts

## Purpose
Locates every place `openapi.yaml` lets a request carry an id (path parameters, query parameters, body fields) by matching the resolved schema's `pattern` against the shared `Id` pattern. It uses no hand-kept route list. `malformed-ids.test.ts` walks these locations to check the one-answer-per-position rule on every declared route, including routes added later.

## Key elements
- `Segment`: type, `string | number`. It is one step down a body: an object key, or `0` for the first element of an array.
- `isContractId(node)`: true when the node's `pattern` equals `CONTRACT_ID_PATTERN`.
- `idFieldsOf(node, prefix)`: recursively collects the key paths to every id-typed field in a resolved schema. It descends into `properties`, `items` (using segment `0`), and `oneOf`/`anyOf` variants. It stops at the first id node it finds.
- `idPathParameters(operation)`: names of the operation's path parameters whose schema is an id.
- `idQueryFields(operation)`: key paths to ids in query parameters. Each path starts with the parameter name.
- `idBodyFields(operation)`: key paths to ids in the operation's `bodySchema`.
- `fieldName(segments)`: joins segments with `.` to give the field name a 422 reports, e.g. `items.0.productId`.
- `setPath(target, segments, value)`: writes `value` at a path in `target`. It creates missing intermediate objects, or arrays when the next segment is a number. It mutates `target` in place and returns nothing.

## Relationships
- Imports `CONTRACT_ID_PATTERN` from `src/infrastructure/http/ids.ts`. The production id pattern is therefore the one source of truth for what counts as an id.
- Imports the `Operation` and `SchemaNode` types from `spec-walk.ts`. The walker supplies the resolved operations and schemas that these helpers inspect.
- `tests/integration/malformed-ids.test.ts` is the main consumer. It uses these helpers to find id positions and to inject malformed values.
- `tests/fuzz/negative.fuzz.test.ts` and `spec-arbitraries.ts` sit next to this file in the graph. The file content shows no direct interaction with them.

## Notes
- Detection is by pattern equality, not by field name or by `$ref`. It only works on schemas already resolved by the spec walker, and a field with a different pattern is not treated as an id.
- Array handling covers only index `0`, so only the first element is represented.
- `idFieldsOf` returns `[prefix]` for an id node, so a top-level id yields an empty path `[]`.
- `setPath` does not replace an existing object or array on the way down. It does replace a non-object intermediate value.
