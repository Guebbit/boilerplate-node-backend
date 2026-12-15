---
source: tests/integration/conditional-writes-core.test.ts
source_sha256: b33d0a1469bcd5126a72cacfc4070a43a592e51b82183a81dd4313eb4101633e
context_sha256: 807002f4c93758588c336f6c1279484bf384517b2fc7ae46db8c76c968843796
generated_at: 2026-12-14T13:06:57.861602+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/conditional-writes-core.test.ts

## Purpose
Integration tests for conditional writes (RFC 9110 §13.1.1) on versioned rows. A read returns an `ETag`, a write may send `If-Match`, and the API answers 412 `PRECONDITION_FAILED` if the row changed since the caller read it. On the "core" tier the same rule set is driven through notes, users, the caller's own account, webhook subscriptions and languages (locales). The version is the row's `editRevision` counter.

## Key elements
- `Resource` interface: describes what a versioned resource needs to be tested uniformly. Its fields are `name`, `collection`, `seed`, `edit`, `expected`, `stored`, and optionally `readyToDelete` and `deleteQuery`.
- `RESOURCES`: the five resource definitions (note, user, own account, webhook subscription, language). Each edits one field that no lifecycle rule guards.
- `storedRevision(collection, id)`: reads `editRevision` straight from the Mongo collection through `mongoose.connection`.
- `etagOf(response)`: returns the `ETag` header, throwing if it is missing.
- `editPartOf(response)`: extracts the edit-counter part of the two-part ETag, `"<editRevision>.<digest>"`.
- `describe.each(RESOURCES)` suite, which checks each resource for:
  - an ETag on item read that matches the stored counter, with `editRevision` not exposed in the body;
  - the counter rising by one per edit;
  - a write with a matching `If-Match` succeeding and returning a new ETag;
  - a stale tag returning 412 `PRECONDITION_FAILED` and leaving the row unchanged;
  - a write with no header being unconditional (last writer wins);
  - `*` being accepted for an existing row;
  - malformed or weak tags (`garbage`, `"unclosed`, `W/"1"`) returning 412;
  - two concurrent edits with the same tag giving exactly one 200 and one 412.
- `describe('a language: what moves its edit tag')`: locale-specific cases. They include a lowercase tag in the path (`/locales/pt-br`) matching, and a dictionary write not moving the tag. It uses a `resourceNamed` helper that is not defined in the visible part of the file.

## Relationships
- `tests/support/http.ts` (imported as `@tests/http`) supplies `api()` and `authenticateAs()`. `tests/support/setup-test-db.ts` supplies `setupTestDb()`, which is called at module level.
- `src/infrastructure/persistence/versioning.ts` is the implementation under test. The file imports `PreconditionFailedError`, `runWithPrecondition`, `versionOf` and `etagOf` (aliased `etagFor`) from it.
- The model files for notes, users, webhooks and locales are used to read back stored fields (`noteModel`, `userModel`, `webhookSubscriptionModel`, `localeModel`).
- `src/modules/users/tests/factories.ts` (`createUser`) and `src/modules/locales/tests/factories.ts` (`givenLocale`) seed rows.
- The imports also include `userRepository`, `webhookSubscriptionRepository`, `localeRepository` and `setPassword` from `src/modules/users/services/credentials.ts`. The visible portion of the file does not use them, so they are probably for the later tests.
- `tests/support/api.ts` is a graph neighbor, but the visible portion does not use it directly.

## Notes
- The language is addressed by its tag (`/locales/pt-BR`), while its version lives on the row. It is the only resource whose path id is not its `_id`.
- The "account" and "user" resources share the `users` collection.
- `readyToDelete` and `deleteQuery` are defined on `Resource`, but only `readyToDelete?.()` is called in the visible tests. No visible resource defines `readyToDelete`, and only the webhook subscription sets `deleteQuery` (to `''`).
- Weak (`W/`) and malformed `If-Match` values must give 412. They are never treated as a missing header.
