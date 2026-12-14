---
source: src/infrastructure/object-guards.ts
source_sha256: 7efb36d28d7594da9dbc594b9ecd33b1af98924c89d9342a0b73039edc00b94a
context_sha256: 927605e4d108027d94f1fde414d9ad8e154111cf4461606e00eda0b31e1e4fea
generated_at: 2026-12-14T07:56:30.830611+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/object-guards.ts

## Purpose
Small, generic value guards and object helpers that have no more specific home. They are narrow enough that unrelated call sites (i18n dictionary merging, locale key trees, HTTP request bodies, test factories) would otherwise each hand-write the same one.

## Key elements
- `isPlainObject(value)`: type guard narrowing `unknown` to `Record<string, unknown>`. It excludes `null` and arrays, which a bare `typeof value === 'object'` check would let through. Callers treat those two as leaves, not nodes to descend into.
- `stripUndefined(source)`: returns a copy of the object without keys whose value is `undefined`. The return type is cast back to `T`. It is deliberately not named `compact`, to avoid confusion with lodash's array-only, falsy-dropping function.
- `fillOmittedWithNull(body, fields)`: copies `body` and sets every field in `fields` that is absent (checked with `in`) to `null`. This expresses a PUT body ("the body IS the new resource", RFC 9110 §9.3.4) as the equivalent PATCH change-set, because the write side only treats an explicit `null` as "clear". It is used by a PUT body and by a PUT translation entry.

## Relationships
- `src/infrastructure/http/request.ts`: `readInput` uses `stripUndefined` so a `||`-merged request doesn't pass explicit `undefined`s into a Mongoose filter.
- `tests/unit/infrastructure/object-guards.test.ts`: unit tests for these helpers.
- `src/infrastructure/surfaces/create-update-controller.ts`, `src/infrastructure/http/middlewares/json-object.ts`, `src/infrastructure/i18n/catalog.ts`, and the `scripts/contracts/*` files are graph neighbors. Beyond what the header comment says (i18n merging, locale trees, request bodies), the file doesn't show which of them use which export.
- Test factories are named in the doc comments as consumers of `stripUndefined`.

## Notes
- `stripUndefined` is shallow. It only filters top-level keys.
- `stripUndefined` matters for factories because `{ title: undefined }` spread over a default would override it and shadow the model's own `default:`.
- `fillOmittedWithNull` only adds `null` for absent keys. A key present with value `undefined` is left alone, since `in` is true for it.
- The `isPlainObject` guard accepts any non-null, non-array object, including class instances, `Date`, and `Map`. It doesn't check the prototype.
