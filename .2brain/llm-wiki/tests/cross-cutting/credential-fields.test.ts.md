---
source: tests/cross-cutting/credential-fields.test.ts
source_sha256: 55213e8825d71dfaf4b1c842bdd0cad14bcd563b16d89b61482b6273f92bb02c
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:55:58.120683+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/credential-fields.test.ts

## Purpose
A cross-cutting Jest test that checks that no credential-shaped field survives `toJSON()` serialization on any Mongoose model. A field such as `password`, `tokenHash` or `secret` is only kept off the wire by an `omit` entry beside the schema field. That entry is a second edit nothing enforces. The test builds a document for every registered model, fills its credential-shaped paths with a sentinel, serializes it, and fails if any such key remains. It needs no database connection.

## Key elements
- `CREDENTIAL_SHAPE`: case-insensitive regex (`password|token|secret|salt|apikey|api_key|credential|privatekey|otp`). It matches on name shape, not a list of known fields, so it catches fields nobody has added yet.
- `PUBLISHABLE`: the exemption list of `{ model, key, because }`. It currently holds `WebhookSubscription.secretIds`, `WebhookSubscription.retiringSecrets` and `AuditLog.actorCredentialId`. Each entry carries a written reason.
- `registerAllModels()`: scans `MODULES_ROOT` for `<module>/model.ts` and loads each with `jest.requireActual`. This fills `mongoose.models` without a hand-kept import list.
- `subSchema(type)`: returns the sub-schema if a path is a subdocument or document array, detected by the presence of `schema`.
- `sensitivePaths(schema)`: lists credential-shaped paths, including one level of subdocument children.
- `secretValues(schema)`: builds constructor values that set only credential-shaped paths to `'SENSITIVE'`. Subdocument secrets are wrapped in a one-element array. Other fields keep their defaults.
- `keysWithin(value)`: returns every key at every depth of a serialized payload as dotted paths.
- `isPublishable(model, key)`: checks a model and key against `PUBLISHABLE`.

Tests:
- **Canary:** at least 8 models are registered, and at least 1 has a credential-shaped path.
- **Main assertion:** `toJSON()` output has no credential-shaped leaf key unless it is exempted, reported as `Model.key reaches the wire`.
- **Stale exemptions:** every `PUBLISHABLE` model still exists in `mongoose.models`.
- **Reasons:** every `because` is at least 20 characters after trimming.

## Relationships
- Imports `MODULES_ROOT` from `@tests/paths`, which resolves to `tests/support/paths.ts`. `registerAllModels()` uses it as the directory to scan for modules.
- The header says other cross-cutting sweeps discover modules the same way.
- The header also mentions a "twin" test that reads resources as text for credential-shaped names. This file covers the case where the wire shape comes from a runtime transform.

## Notes
- `select: false` is not enough, because it only affects queries. Login selects `+password` on purpose, so the test exercises the schema's `toJSON` transform on a document that holds the value.
- Only credential-shaped paths are populated. Leaving them undefined would hide a leak, because the key would be missing for the wrong reason.
- Only the leaf key name is tested against the regex, but exemptions match the full dotted key. Nested exemptions would need the full path.
- The header says `PUBLISHABLE` was empty at one point and that new entries need a reason and a reviewer, since each one weakens the rule.
- The canary guards against a vacuous pass when no models or sensitive fields are found.
