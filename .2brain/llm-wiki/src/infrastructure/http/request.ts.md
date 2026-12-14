---
source: src/infrastructure/http/request.ts
source_sha256: 99b45d1b337bd610bf200331f01726189ea197bebc2b25bc753145e2a60e35bb
context_sha256: 33fde4a01ad9182a65b4a0d0058107ae984ac805f158adb5068380f251ae9443
generated_at: 2026-12-14T07:53:56.447763+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/request.ts

## Purpose
Multi-source input binding for Express routes. A value can arrive as a route param, a query string, or a JSON/multipart body field, and one controller often serves an operation plus its aliases (e.g. `GET /notes?text=x` and `POST /notes/search {text}`). This module owns the binding rules behind one entry point, `readInput`, so controllers don't re-assemble them.

## Key elements
- **`readInput(request, declaration)`**: the main entry point. Reads a route's input according to a `RequestInputDeclaration` and returns `Record<string, unknown>` plus declared ids typed as `string`. It decodes a transport; it does not validate.
  - Precedence goes by presence: the highest source carrying a key wins, whatever its value.
  - Declared `ids` are the one `||` chain, so an empty value falls through to the next source.
  - Explicit `undefined` keys are dropped.
  - Absent stays absent (no defaulting to `false` or `[]`), so partial updates can't wipe unsent fields.
  - Only string transports (params, query, multipart body) are decoded. A JSON body keeps its own types, and decoding happens per source.
- **`RequestInputDeclaration<TId>`**: per-route declaration with `surface`, plus optional `ids`, `booleans`, `anyTrue`, `numbers`, `stringArrays`, `csvLists` and `jsonFields`. These keys add no sources; they only say how specific fields are resolved or decoded.
  - `anyTrue` fields are ORed across sources instead of ranked, and are also decoded as booleans. This exists for `hardDelete`.
- **`RequestSurface`**: closed union `'search' | 'list' | 'write' | 'create' | 'delete' | 'path'`.
- **`RequestInputSource`**: `'params' | 'body' | 'query'`.
- **`SURFACE_SOURCES`** (private): sources per surface, highest precedence first:
  - `search`: body, query
  - `list`: query
  - `write`: params, body
  - `create`: body
  - `delete`: params, query
  - `path`: params
- **`bodyRecordOf(request)`**: returns `request.body` as a plain object, or `{}` for `undefined`, arrays, scalars or `null`. It accepts `Pick<Request, 'body'>`.
- **`parseFormBoolean`** (exported): decodes string booleans via `parseBooleanWord`. Unrecognised values are returned untouched.
- **`parseFormCsvList`** (exported): splits comma-separated or repeated values into trimmed tokens. A blank value returns `undefined`, and a non-string value is returned untouched.
- **`parseFormNumber`** and **`parseFormJson`** (private): decode finite numbers (an empty string is left alone) and JSON strings. Invalid input is returned untouched.

## Relationships
- Imports `parseBooleanWord` from `src/infrastructure/config/fields.ts` for boolean decoding.
- Imports `isPlainObject` and `stripUndefined` from `src/infrastructure/object-guards.ts`.
- Uses `coerceStringArray` and `getJson` from `@guebbit/js-toolkit`, and the `Request` type from Express.
- `schemas.ts` reuses the exported `parseFormBoolean` for its multipart boolean schemas.
- `uploads.ts` uses `bodyRecordOf`, which is why that function takes only `Pick<Request, 'body'>`.
- The surface controllers (`create-delete-controller.ts`, `create-list-controller.ts`, `create-search-controller.ts`, `create-update-controller.ts`) are the natural consumers of `readInput`, matching the `delete`, `list`, `search` and `write` surfaces. The visible code doesn't show their call sites.

## Notes
- Decoders deliberately return unrecognised input untouched, so the downstream schema validator reports the error.
- `?hardDelete=false` must not be read as `true`, which is why `!!value` is not used for booleans.
- `?sort=` (blank) means "not sent", not an empty list.
- A JSON body's arrays are taken as sent. CSV splitting applies only to string transports.
- A GET's body is never parsed, so `search`'s body source only applies to POST.
- Precedence rules are documented in `docs/understand/request-input.md`.
