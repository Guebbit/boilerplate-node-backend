---
source: src/infrastructure/http/request.ts
source_sha256: 3d51fdac95140cf418744058e89bca8085c6ee450150d27c02736e1822d6976d
context_sha256: 33fde4a01ad9182a65b4a0d0058107ae984ac805f158adb5068380f251ae9443
generated_at: 2026-12-24T23:44:38.976294+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/request.ts

## Purpose
Multi-source input binding for HTTP controllers. A value can arrive as a route param, a query string or a JSON/multipart body field, and one endpoint often accepts several of these (for example `GET /notes?text=x` and `POST /notes/search {text}`). This module owns the binding and decoding rules behind a single entry point, `readInput`, so controllers don't each re-assemble them.

## Key elements
- **`readInput(request, declaration)`**: the main entry point. It reads the sources the declared surface allows and decodes string-transported fields. It returns `Record<string, unknown>`, with declared `ids` typed as `string`. It decodes a transport but does not validate, so unrecognised values reach the downstream schema intact. Its rules:
  - The highest-precedence source that carries a key wins, whatever its value.
  - Declared `ids` are the exception: an empty value falls through to the next source (an `||` chain).
  - Keys that are explicitly `undefined` are dropped.
  - Absent stays absent, with no defaulting to `false` or `[]`, so a partial update can't wipe fields that weren't sent.
  - Only string transports (params, query, multipart body) are decoded. A JSON body keeps its own types.
  - Decoding runs per source, not on the merged result.
- **`RequestInputDeclaration<TId>`**: what a route declares.
  - `surface` picks the sources.
  - `ids` lists identifier fields.
  - `booleans`, `numbers`, `stringArrays`, `csvLists` and `jsonFields` say how specific fields are decoded.
  - `anyTrue` lists boolean fields that are OR'd across sources instead of ranked.
- **`RequestSurface`**: a closed union: `'search' | 'list' | 'write' | 'create' | 'delete' | 'path'`.
- **`RequestInputSource`**: `'params' | 'body' | 'query'`.
- **`SURFACE_SOURCES`** (internal): maps each surface to its sources, highest precedence first.
  - `search`: body, query
  - `list`: query
  - `write`: params, body
  - `create`: body
  - `delete`: params, query
  - `path`: params
- **`parseFormBoolean`** (exported): decodes boolean words via `parseBooleanWord`. Anything unrecognised is returned untouched.
- **`parseFormCsvList`** (exported): splits comma-separated values, including repeated keys, into trimmed tokens. A blank value becomes `undefined`. A non-string value is returned untouched.
- **`parseFormNumber`** and **`parseFormJson`** (internal): decode numbers and JSON strings. Empty or non-finite numbers and invalid JSON are returned untouched.
- **`bodyRecordOf(request)`** (exported): returns `request.body` as a plain object, or `{}` for `undefined`, arrays and scalars. It takes `Pick<Request, 'body'>`.

## Relationships
- Imports `parseBooleanWord` from `src/infrastructure/config/fields.ts` and `isPlainObject` / `stripUndefined` from `src/infrastructure/object-guards.ts`. It also uses `coerceStringArray` and `getJson` from `@guebbit/js-toolkit`.
- The doc comments say `parseFormBoolean` is exported for the multipart boolean schemas in `schemas.ts`, and that `bodyRecordOf` is called from `uploads.ts`, which only has a body to give it.
- The delete, list, search and update controller factories under `src/infrastructure/surfaces/` are neighbors. This excerpt doesn't show how they use the module, but the surface names (`delete`, `list`, `search`, `write`) match them.
- The other neighbors (`ids.ts`, the cache, origin and rate-limit middlewares, `metrics-http.ts`, `authorizations.ts`, `staff-read.ts`) have no visible interaction in the part of the file shown.

## Notes
- `!!'false'` is `true`, so booleans must be decoded explicitly. The comments give `?hardDelete=false` deleting a record permanently as the motivating bug.
- `hardDelete` is the intended `anyTrue` field. A stated `true` from any source wins, an undecodable value passes through, and otherwise the result is `false`, or absent if no source stated it.
- Blank strings mean "not sent": an empty number stays a string rather than becoming `0`, and a blank CSV list becomes `undefined`.
- `csvLists` are split on the string transports only. A JSON body's array is taken as sent, so a CSV inside an item is refused, not split.
- `parseFormJson` checks `parsed === undefined` instead of using `??`, because valid JSON can decode to `null`, `0` or `''`.
- Adding a new precedence combination means adding a new `RequestSurface` deliberately. The type is closed on purpose.
