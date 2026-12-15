---
source: tests/cross-cutting/serialize.property.test.ts
source_sha256: 5bdb896745bd53b1363395c2578fbf8288166aa8d614b66ad4dabb921337e510
context_sha256: e8d0ffa6842d1226851cc21f32ccc87f304d00018a3a045d5530a1c6618e68be
generated_at: 2026-12-14T13:02:08.117377+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/serialize.property.test.ts

## Purpose
Property-based tests (fast-check) for `applySerialization` in `src/infrastructure/persistence/serialize.ts`, the single place where a stored document becomes a wire payload. They assert guarantees that must hold for any document shape: `_id` becomes `id`, `__v` is removed, and every `omit` key is removed. A leaked `_id` or `__v` is a contract violation, because most API schemas are `additionalProperties: false`. The tests also cover the `.lean()`/`.aggregate()` path, where Mongoose does none of this work itself.

## Key elements
- `RUN`: shared fast-check settings with a fixed seed (`20_260_809`), 300 runs, and `endOnFailure: true`, so a failure replays.
- `fakeSchema()`: a stub schema with no-op `set` and `eachPath`, so no real Mongoose schema is needed.
- `buildTransform(options?)`: calls `applySerialization(fakeSchema(), options)` and returns the `SerializeTransform`.
- `documentKey()`: arbitrary string keys, excluding `__proto__`. Spreading an object with that key sets the copy's prototype instead of creating a key, so including it would only produce counterexamples about the test.
- `documentLike()`: arbitrary dictionaries (up to 8 keys) of JSON values.
- `withReservedFields()`: a `documentLike()` body with `_id` and `__v` added, so every case exercises both.
- The `describe('applySerialization — universal guarantees')` block checks these properties:
  - `_id` is never left on the output.
  - `__v` is never left on the output.
  - `_id` becomes a string `id` equal to the input id.
  - With `dropId: true`, neither `_id` nor `id` is present.
  - Every `omit` key is absent.
  - Keys that weren't targeted are kept. This guards against a transform that drops too much.
  - The same input object is returned, mutated in place.
  - The transform is idempotent.
  - It never throws, even for `fc.anything()` values.
  - The `after` hook runs exactly once and sees the document with `_id` already stripped.

## Relationships
- Imports `applySerialization` and the `SerializeTransform` type from `src/infrastructure/persistence/serialize.ts`, the only module under test.

## Notes
- Presence checks use `Object.hasOwn`, not `toHaveProperty`. The latter walks the prototype chain, so it would report inherited names like `toString` as present.
- The seed is fixed. Per the header comment, a counterexample is written back as an example test with its seed in a comment.
- Inputs are shallow-copied (`{ ...document_ }`) before each call, because the transform mutates in place.
- Comments mention `normalize` in `@infrastructure/persistence/create-repository` as a consumer that relies on the same-object return. It is not imported here.
