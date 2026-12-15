---
source: src/infrastructure/http/request.ts
source_sha256: 99b45d1b337bd610bf200331f01726189ea197bebc2b25bc753145e2a60e35bb
context_sha256: 33fde4a01ad9182a65b4a0d0058107ae984ac805f158adb5068380f251ae9443
generated_at: 2026-12-14T10:44:57.997704+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/request.ts

## Purpose
Multi-source input binding for Express routes. A value can arrive as a route param, a query string, or a JSON/multipart body field, and one controller often serves an operation plus its aliases (`GET /notes?text=x` and `POST /notes/search {text}`). This module owns the binding and decoding rules behind a single entry point, `readInput`, so controllers don't re-assemble them.

## Key elements
- **`readInput(request, declaration)`**: the main entry point. Reads a route's input according to a `RequestInputDeclaration` and returns `Record<string, unknown> & Partial<Record<TId, string>>`. Rules:
  - Precedence goes by presence over the surface's sources, highest first. The highest source carrying a key wins, whatever its value.
  - Declared `ids` are the one `||` chain, so an empty value falls through to the next source.
  - Explicit `undefined` keys are dropped.
  - Absent stays absent, with no defaulting to `false` or `[]`.
  - Only string transports (params, query, multipart body) are decoded. A JSON body keeps its own types.
  - Decoding is per source, and only for keys that are present.
  - Output is `unknown` because this layer decodes a transport and does not validate. Declared ids are the exception.
- **`RequestInputDeclaration<TId>`**: per-route declaration with `surface`, `ids`, `booleans`, `anyTrue`, `numbers`, `stringArrays`, `csvLists` and `jsonFields`. Only `surface` selects sources. The other keys only say how specific fields are resolved or decoded.
- **`RequestSurface`**: closed union `'search' | 'list' | 'write' | 'create' | 'delete' | 'path'`.
- **`RequestInputSource`**: `'params' | 'body' | 'query'`.
- **`SURFACE_SOURCES`** (private): source precedence per surface, highest first:
  - `search`: body, query
  - `list`: query
  - `write`: params, body
  - `create`: body
  - `delete`: params, query
  - `path`: params
- **`anyTrue` fields**: OR'd across sources instead of ranked, and decoded as booleans automatically. Any source `true` wins, and an undecodable value passes through untouched. Otherwise the result is `false`, or absent if no source stated one. Exists for `hardDelete`.
- **`parseFormBoolean`** (exported): decodes boolean strings via `parseBooleanWord`. Non-strings and unrecognised values are returned untouched. Also used by `schemas.ts`.
- **`parseFormCsvList`** (exported): splits comma-separated strings, or arrays of them, into trimmed, non-empty tokens. A blank result returns `undefined`. Values that are not strings all the way down are returned untouched.
- **`parseFormNumber`** (private): trims and converts to a finite number. A blank string or non-number is returned untouched.
- **`parseFormJson`** (private): decodes JSON strings via `getJson`. Invalid JSON is returned untouched.
- **`bodyRecordOf(request)`**: returns `request.body` as a plain object, or `{}` for `undefined`, arrays, scalars or `null`. It takes `Pick<Request, 'body'>` so `uploads.ts` can call it.

## Relationships
- **`src/infrastructure/config/fields.ts`**: supplies `parseBooleanWord`, which `parseFormBoolean` uses.
- **`src/infrastructure/object-guards.ts`**: supplies `isPlainObject` and `stripUndefined`, used for body narrowing and for dropping undefined keys.
- **`@guebbit/js-toolkit`** (external): supplies `coerceStringArray` and `getJson`.
- **`src/infrastructure/http/schemas.ts`**: reuses the exported `parseFormBoolean` for its multipart boolean schemas.
- **`src/infrastructure/http/uploads.ts`**: calls `bodyRecordOf`, which is why that helper is typed on `body` alone.
- **`src/infrastructure/surfaces/create-delete-controller.ts`, `create-list-controller.ts`, `create-search-controller.ts`, `create-update-controller.ts`**: the controller factories whose route surfaces (`delete`, `list`, `search`, `write`) match the declarations `readInput` takes.
- The remaining neighbors (`ids.ts`, the cache, origin and rate-limit middlewares, `metrics-http.ts`, `authorizations.ts`, `staff-read.ts`) do not appear in the visible part of the file.

## Notes
- Do not use `!!value` for string-transported flags. `!!'false'` is `true`, which once made `?hardDelete=false` permanently delete a record.
- A blank numeric string is left alone because `Number('')` is `0`, and a blank field means "not sent".
- `parseFormJson` checks `parsed === undefined` rather than using `??`, because valid JSON can decode to `null`, `0` or `''`.
- `csvLists` are decoded only on the string transports. A JSON body array is taken as sent, so a CSV inside an item is refused rather than split.
- Adding a new surface combination is deliberate: it has to be added to `RequestSurface` and `SURFACE_SOURCES` and reviewed against `docs/understand/request-input.md`.
