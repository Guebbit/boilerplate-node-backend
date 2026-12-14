---
source: tests/cross-cutting/credential-fields.test.ts
source_sha256: e74ec964733d12d8fccded65452c720945c048a6830a853d1adc471330ca76d9
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:28:51.067120+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/credential-fields.test.ts

## Purpose
A cross-cutting Jest test that checks no credential-shaped property survives `toJSON()` serialization on any registered Mongoose model. It exists because keeping a password hash or session digest out of responses depends on a manually maintained `omit` list. A new schema field with no matching `omit` entry would otherwise go unnoticed. The test needs no database connection.

## Key elements
- `CREDENTIAL_SHAPE`: case-insensitive regex (`password|token|secret|salt|apikey|api_key|credential|privatekey|otp`). It matches by shape rather than by a list of known fields, so it can catch fields nobody has added yet.
- `PUBLISHABLE`: allowlist of `{ model, key, because }` exemptions for keys that look credential-shaped but are safe to publish. It is empty today.
- `registerAllModels()`: scans `MODULES_ROOT` and loads each `<module>/model.ts` with `jest.requireActual`, so `mongoose.models` holds every model, including ones added later.
- `subSchema(type)`: returns the schema behind a subdocument path (identified by the presence of a `schema` property), or `undefined`.
- `secretValues(schema)`: builds an input that sets only the credential-shaped paths to `'SENSITIVE'`. It also covers credential-shaped paths inside subdocument schemas, wrapped in a one-element array. Other fields keep their defaults.
- `keysWithin(value, prefix)`: flattens a serialized payload into dotted key paths at every depth, descending through arrays.
- `isPublishable(model, key)`: checks a model and key against `PUBLISHABLE`.
- Tests:
  - A canary that at least one model is registered.
  - The main sweep: for each model, build a document with secrets filled in, call `toJSON()`, and fail on any credential-shaped leaf key that is not exempted.
  - `PUBLISHABLE` must not name models that no longer exist.
  - Every exemption must carry a `because` of at least 20 characters after trimming.

## Relationships
- Imports `MODULES_ROOT` from `@tests/paths`, which corresponds to `tests/support/paths.ts`. It uses this to find module directories for model discovery.

## Notes
- `select: false` does not protect a document that already holds the value, so the test exercises the serialization transform (`toJSON`) rather than queries.
- Only the last segment of each dotted key is matched against `CREDENTIAL_SHAPE`, but exemptions are matched against the full dotted key.
- The stale-exemption check only tests whether the model still exists, not whether the key does.
- `jest.requireActual` is used because a bare `require` is banned repo-wide.
- The canary only requires at least one model, since the base tier has one model and no secrets. The sweep is mainly meant to guard what forks add.
