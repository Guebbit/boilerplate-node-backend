---
source: tests/support/spec-ids.ts
source_sha256: 9ce927acf0dd63d95d016aba62a79d16523221ce1be42901992fa40834799503
context_sha256: 429b64f309f078fe70700c358cdbe5b9fa82f51427c37e7ba30c33868497c202
generated_at: 2026-12-14T08:52:16.849869+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-ids.ts

## Purpose
Test-support helpers that locate every place `openapi.yaml` lets a request carry an id (path params, query params, JSON body fields). Ids are identified by matching the shared `Id` schema's pattern (`CONTRACT_ID_PATTERN`) rather than a hand-maintained list, so `malformed-ids.test.ts` can check the one-answer-per-position rule on every declared route, including routes added later.

## Key elements
- `Segment` – type for one step down a body: an object key (`string`) or `0`/number for an array slot.
- `isContractId(node)` – true when a resolved schema node's `pattern` equals `CONTRACT_ID_PATTERN`.
- `idFieldsOf(node, prefix?)` – recursively collects the key paths of all id-typed fields in a resolved schema. It descends into `properties`, `items` (recorded as segment `0`), and `oneOf`/`anyOf` variants (same prefix).
- `idPathParameters(operation)` – names of path parameters whose schema is the contract id.
- `idQueryFields(operation)` – id paths within query parameters, each starting with the parameter name.
- `idBodyFields(operation)` – id paths within the operation's `bodySchema`.
- `fieldName(segments)` – joins segments with `.` into the dotted name a 422 reports (e.g. `items.0.productId`).
- `setPath(target, segments, value)` – writes `value` at a path in a mutable object, creating intermediate objects, or arrays when the next segment is a number. Existing non-null objects are reused.

## Relationships
- Imports `CONTRACT_ID_PATTERN` from `src/infrastructure/http/ids.ts`, tying spec detection to the runtime id definition.
- Imports the `Operation` and `SchemaNode` types from `tests/support/spec-walk.ts`, which supplies the resolved operations and schemas these helpers inspect.
- Per its header comment, `tests/integration/malformed-ids.test.ts` uses these helpers to walk id positions.
- `tests/support/spec-arbitraries.ts` and `tests/fuzz/negative.fuzz.test.ts` are neighbors in the graph, but this file shows no direct interaction with them.

## Notes
- Detection relies on exact pattern equality, so an id schema with a different pattern is not recognized.
- `idFieldsOf` only follows `properties`, `items`, `oneOf` and `anyOf`. Other composition keywords are not traversed.
- Array items are represented only by index `0`, which stands for the first element.
- `setPath` mutates `target` and does not validate that it is an object.
