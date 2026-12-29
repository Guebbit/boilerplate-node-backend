---
source: src/infrastructure/http/request.ts
source_sha256: 6c382bb0de657ad7d5c2b91d153c6b553e0cbcdbc3a33660466e4ebaa2e17eb7
context_sha256: 33fde4a01ad9182a65b4a0d0058107ae984ac805f158adb5068380f251ae9443
generated_at: 2026-12-29T06:07:29.283982+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/request.ts

## Purpose
Multi-source input binding for Express routes. A value can arrive as a route param, a query string or a JSON/multipart body field. One controller can therefore serve an operation and its aliases, such as `GET /notes?text=x` and `POST /notes/search {text}`. The file owns the binding rules behind a single entry point, `readInput`, so controllers don't re-assemble them.

## Key elements
- **`readInput(request, declaration)`** is the main entry point. It reads a route's input according to a `RequestInputDeclaration` and returns a `Record<string, unknown>`, plus declared ids typed as `string`. Its rules:
  - The highest-precedence source that carries a key wins, whatever its value. Declared `ids` are the exception: they use an `||` chain, so an empty value falls through to the next source.
  - Keys with an explicit `undefined` value are dropped.
  - Absent fields stay absent. They are not defaulted to `false` or `[]`, so a partial update can't wipe what wasn't sent.
  - Only string transports (params, query, multipart body) are decoded. A JSON body keeps its own types.
  - It decodes but doesn't validate. Anything unrecognised is passed through for the downstream schema to reject.
- **`RequestInputDeclaration<TId>`** is the per-route declaration:
  - `surface` selects which sources are read.
  - `ids` lists the identifier fields.
  - `booleans`, `numbers`, `stringArrays`, `csvLists` and `jsonFields` name the fields to decode.
  - `anyTrue` names boolean fields resolved by OR across sources instead of by precedence. It exists for `hardDelete`, where a default-shaped `false` shouldn't outrank a stated `true`.
- **`RequestSurface`** is the closed set `'search' | 'list' | 'write' | 'create' | 'delete' | 'path'`.
- **`RequestInputSource`** is `'params' | 'body' | 'query'`.
- **`SURFACE_SOURCES`** maps each surface to its sources, highest precedence first:
  - `search`: body, query
  - `list`: query
  - `write`: params, body
  - `create`: body
  - `delete`: params, query
  - `path`: params
- **`bodyRecordOf(request)`** returns `request.body` as a plain object, or `{}` if the body is undefined, an array or a scalar. It takes `Pick<Request, 'body'>`, so `uploads.ts` can call it.
- **`parseFormBoolean`** (exported) decodes `'true'`/`'false'`-style strings via `parseBooleanWord`. Unrecognised values are returned untouched. `schemas.ts` uses it for its multipart boolean schemas.
- **`parseFormCsvList`** (exported) splits comma-separated lists such as `sort=-price,title`. It handles repeated keys, trims tokens, and returns `undefined` for blank input. Values that aren't strings throughout are returned untouched.
- **`parseFormNumber`** and **`parseFormJson`** (module-private) decode numbers and JSON-encoded strings. Both return the original value when decoding fails.

## Relationships
- `src/infrastructure/config/fields.ts` provides `parseBooleanWord`, which `parseFormBoolean` uses.
- `src/infrastructure/object-guards.ts` provides `isPlainObject` (used by `bodyRecordOf`) and `stripUndefined`.
- `src/infrastructure/http/schemas.ts` imports `parseFormBoolean` for its multipart boolean schemas.
- `src/infrastructure/http/uploads.ts` calls `bodyRecordOf` with only the `body` part of the request.
- External packages: `@guebbit/js-toolkit` supplies `coerceStringArray` and `getJson`. Express supplies the `Request` type.
- `src/infrastructure/surfaces/create-*-controller.ts` files (delete, list, search, update) are presumably the callers of `readInput`, since the surfaces match the controller kinds. The visible excerpt doesn't show the call sites.

## Notes
- `parseFormBoolean` exists because `!!'false'` is `true`. That bug previously let `?hardDelete=false` permanently delete a record.
- `parseFormNumber` leaves empty strings alone, because a blank field means "not sent", not zero.
- `parseFormJson` checks `parsed === undefined` rather than using `??`, so valid JSON results of `null`, `0` or `''` are kept.
- Decoding runs per source, not on the merged result, because whether a value needs decoding depends on where it came from.
- Precedence is tied to the surface, not chosen per controller. A new combination has to be added deliberately to the closed `RequestSurface` set.
- Further rules are documented in `docs/understand/request-input.md`.
