---
source: tests/cross-cutting/serialize.property.test.ts
source_sha256: 5bdb896745bd53b1363395c2578fbf8288166aa8d614b66ad4dabb921337e510
context_sha256: e8d0ffa6842d1226851cc21f32ccc87f304d00018a3a045d5530a1c6618e68be
generated_at: 2026-12-14T08:33:22.317354+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/serialize.property.test.ts

## Purpose
Property-based tests (fast-check) for `applySerialization` in `src/infrastructure/persistence/serialize.ts`, the single place where a stored document becomes a wire payload. It asserts universal guarantees (`_id` → `id`, `__v` removed, every `omit` key removed) over arbitrary document shapes. This matters because most `openapi.yaml` schemas are `additionalProperties: false`, so one leaked `_id` or `__v` fails the contract tests. Generated inputs cover the `.lean()`/`.aggregate()` path, where raw BSON gets no help from Mongoose.

## Key elements
- `RUN`: shared fast-check settings. It uses a fixed seed (`20_260_809`), 300 runs and `endOnFailure: true`, so failures replay.
- `fakeSchema()` / `buildTransform(options?)`: build a `SerializeTransform` via `applySerialization` using a stub schema (`set`, `eachPath`), so no real Mongoose schema is needed.
- `documentKey()`: arbitrary string keys, excluding `__proto__`. Spreading an object with that key would change the copy's prototype, so the fixture would lose the field.
- `documentLike()`: a dictionary of up to 8 keys with JSON-ish values.
- `withReservedFields()`: a `documentLike()` body plus `_id` and `__v`.
- Properties under `applySerialization — universal guarantees`:
  - `_id` never remains on the output.
  - `__v` never remains on the output.
  - `_id` becomes a string `id` equal to the input.
  - `dropId: true` removes both `_id` and `id`.
  - Every `omit` key is absent, checked with `Object.hasOwn`.
  - Untouched keys are preserved. This guards against over-dropping.
  - The same object is returned, mutated in place.
  - The transform is idempotent (with `omit: ['password']`).
  - It never throws, even for `fc.anything()` values.
  - The `after` hook runs exactly once and sees the document with `_id` already removed.

## Relationships
- Imports `applySerialization` and the `SerializeTransform` type from `src/infrastructure/persistence/serialize.ts`, the only module under test.
- The in-place return test is tied to `normalize` in `@infrastructure/persistence/create-repository`. That function maps over lean rows and keeps the returned value, while the `toJSON` path discards it and keeps the mutation. Neither file is imported here.
- Its header cites the `tests/contract/` tests, which fail on leaked fields.

## Notes
- Assertions use `Object.hasOwn`, not `toHaveProperty`, because the latter walks the prototype chain.
- Counterexamples are meant to be written back as example tests with the seed in a comment.
- Each property passes a shallow copy (`{ ...document_ }`) to the transform, so the generated fixture is not mutated.
- The "never throws" test passes the generated object directly, without a copy.
