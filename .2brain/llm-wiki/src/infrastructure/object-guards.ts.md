---
source: src/infrastructure/object-guards.ts
source_sha256: 7efb36d28d7594da9dbc594b9ecd33b1af98924c89d9342a0b73039edc00b94a
context_sha256: 6edcd7d2b0ca2c481827d995db99262564019d8f0d71e062765da7aa1868aeea
generated_at: 2026-12-14T10:47:51.307648+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/object-guards.ts

## Purpose
Small, generic value guards and object helpers that have no better home. Unrelated call sites (i18n dictionary merging, locale key trees, HTTP request bodies, test factories) would otherwise each hand-write the same helper, so they are shared here.

## Key elements
- `isPlainObject(value)` is a type guard narrowing `unknown` to `Record<string, unknown>`. It returns true for objects that are neither `null` nor arrays. Callers treat `null` and arrays as leaves, not nodes to descend into or index.
- `stripUndefined(source)` returns a copy of the object without keys whose value is `undefined`. It is deliberately not named `compact`, because lodash's `compact` is array-only and drops falsy values. It exists for two reasons:
  - `readInput` in `@infrastructure/http/request` uses it so a `||`-merged request doesn't pass explicit `undefined`s into a Mongoose filter.
  - Test factories use it so `{ title: undefined }` spread over a default doesn't override the model's own `default:`.
- `fillOmittedWithNull(body, fields)` returns a copy of `body` in which every name in `fields` that is absent gets the value `null`. This expresses a PUT body ("the body IS the new resource", RFC 9110 §9.3.4) as the equivalent PATCH change-set, because the write side only treats an explicit `null` as "clear". It is used by a PUT body and by a PUT translation entry.

## Relationships
The neighbor list comes from the dependency graph. The file itself only names these consumers:
- `src/infrastructure/http/request.ts` uses `stripUndefined` in `readInput`.
- Test factories use `stripUndefined`, such as `src/modules/locales/factories.ts` and `src/modules/users/factories.ts`.
- The i18n dictionary merging and locale key tree code (`src/infrastructure/i18n/catalog.ts`, `src/modules/locales/services/keys.ts`) is the kind of caller `isPlainObject` serves.
- The PUT paths (`src/infrastructure/surfaces/create-update-controller.ts`, `src/modules/locales/services/translations.ts`) are the kind of caller `fillOmittedWithNull` serves.

The file has no imports of its own; it is a leaf dependency.

## Notes
- `stripUndefined` casts the result back to `T`. `Object.fromEntries` returns `{ [k: string]: unknown }`, so the type is only an approximation of the surviving keys.
- `stripUndefined` removes only `undefined`. It keeps `null`, which `fillOmittedWithNull` relies on to mean "clear".
- `fillOmittedWithNull` checks `field in filled`, so a field explicitly present with value `undefined` is not replaced with `null`.
