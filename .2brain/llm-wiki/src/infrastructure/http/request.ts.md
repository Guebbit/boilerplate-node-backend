---
source: src/infrastructure/http/request.ts
source_sha256: 3d51fdac95140cf418744058e89bca8085c6ee450150d27c02736e1822d6976d
context_sha256: 33fde4a01ad9182a65b4a0d0058107ae984ac805f158adb5068380f251ae9443
generated_at: 2026-12-24T04:22:51.821745+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/request.ts

## Purpose
Multi-source input binding for Express routes. A value can arrive as a route param, a query string or a JSON/multipart body field, and one controller can serve an operation and its aliases (`GET /notes?text=x` and `POST /notes/search {text}`). This file owns the binding and decoding rules behind one entry point, `readInput`, so controllers don't re-assemble them.

## Key elements
- **`readInput(request, declaration)`**: the main entry point. It returns a `Record<string, unknown>` plus typed declared ids (`Partial<Record<TId, string>>`). Its rules:
  - Precedence goes by key presence over the surface's sources, highest first. The highest source carrying a key wins, whatever its value. Declared `ids` are the exception: they use an `||` chain, so an empty value falls through.
  - Explicit `undefined` keys are dropped.
  - Absent stays absent. There is no defaulting to `false` or `[]`, so a partial update can't wipe unsent fields.
  - Only string transports (params, query, multipart body) are decoded. A JSON body keeps its own types.
  - Decoding is applied per source, before merging.
  - It decodes a transport but does not validate. Unrecognised values reach the downstream schema intact.
- **`RequestInputDeclaration<TId>`**: what a route declares.
  - `surface` is required.
  - `ids` lists real identifiers.
  - `booleans`, `numbers`, `stringArrays`, `csvLists` and `jsonFields` list fields to decode.
  - `anyTrue` lists fields OR'd across sources instead of ranked. `hardDelete` is the motivating case.
- **`RequestSurface`**: a closed set of `'search' | 'list' | 'write' | 'create' | 'delete' | 'path'`.
- **`RequestInputSource`**: `'params' | 'body' | 'query'`.
- **`SURFACE_SOURCES`** (internal): maps each surface to its sources, highest precedence first.
  - `search`: body, query
  - `list`: query
  - `write`: params, body
  - `create`: body
  - `delete`: params, query
  - `path`: params
- **`bodyRecordOf(request)`**: returns `request.body` as a plain object, or `{}` if it is undefined, an array or a scalar. It takes `Pick<Request, 'body'>` so `uploads.ts` can call it.
- **`parseFormBoolean`** (exported): decodes boolean words from strings and leaves unrecognised values untouched. It exists because `!!'false'` is `true`.
- **`parseFormCsvList`** (exported): splits comma-separated values, including repeated keys, into trimmed tokens. A blank value becomes `undefined`. Non-string input is returned untouched.
- **`parseFormNumber`** and **`parseFormJson`** (internal): the number and JSON decoders. Blank strings and non-finite numbers are left as-is. Invalid JSON is left as-is.

## Relationships
- **`src/infrastructure/config/fields.ts`**: supplies `parseBooleanWord`, which `parseFormBoolean` uses.
- **`src/infrastructure/object-guards.ts`**: supplies `isPlainObject` (used by `bodyRecordOf`) and `stripUndefined`.
- **`@guebbit/js-toolkit`**: supplies `coerceStringArray` and `getJson`.
- **`src/infrastructure/http/schemas.ts`**: imports `parseFormBoolean` for its multipart boolean schemas.
- **`src/infrastructure/http/uploads.ts`**: calls `bodyRecordOf` with only the request body.
- **Controller factories** in `src/infrastructure/surfaces/` (`create-delete-controller`, `create-list-controller`, `create-search-controller`, `create-update-controller`): the consumers that read their input through this layer. The `delete` surface and `hardDelete` / `anyTrue` match the delete controller's use case.
- I can't confirm the remaining neighbors (`src/infrastructure/http/ids.ts`, the `cache`, `origin` and `rate-limit` middlewares in `src/infrastructure/http/middlewares/`, `src/infrastructure/observability/metrics-http.ts`, `src/kernel/middlewares/authorizations.ts`, `src/kernel/staff-read.ts`) from the visible portion of the file.

## Notes
- Adding a new surface combination is a deliberate change to the closed `RequestSurface` set, not an ad hoc choice per controller.
- The decode helpers return unrecognised input untouched on purpose, so the validator downstream reports the error. The helpers never throw and never invent a value.
- A blank number string is left alone because `Number('')` is `0`. A blank CSV is treated as "not sent".
- `parseFormJson` checks `parsed === undefined` instead of using `??`, so valid JSON that decodes to `null`, `0` or `''` is kept.
- `anyTrue` fields are decoded as booleans automatically, so they don't also need to be listed in `booleans`.
- Further detail is in `docs/understand/request-input.md`.
