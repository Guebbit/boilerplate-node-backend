---
source: tests/integration/journeys/a-published-note-reaches-its-receiver.test.ts
source_sha256: 6894bd8e5dbaa338cc0843477e41a691a28edf7db6363e9252863cf680853407
context_sha256: 8760d568522480b9610578835d87dafed13dd125d481d38c3b6f4ef1b983f169
generated_at: 2026-12-25T00:47:50.348521+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/journeys/a-published-note-reaches-its-receiver.test.ts

## Purpose
An end-to-end journey test asserting the chain across the `notes`, `webhooks` and `api-keys` modules. An admin subscribes an endpoint to `note.published`. A note stays silent while it is a draft, and publishing it sends exactly one signed delivery. A second publish is refused and sends nothing more. The same flow works when a content integration uses an API key. Each module's own rules are tested elsewhere. The file is tagged `// requires-module: notes, webhooks, api-keys`.

## Key elements
- `receiver` / `afterEach`: module-level handle to the running webhook receiver. It is stopped and cleared after every case.
- `subscribeReceiver()`: starts a webhook receiver and authenticates as `admin`. It POSTs `/webhooks/subscriptions` with `{ url: <receiver>/hook, eventTypes: ['note.published'] }` and reads the signing `secret` from the response, throwing if there is none. It returns an async `received()` function. That function drains the `sweep:webhook-retries` job, then returns the deliveries the endpoint has received, verified against the secret.
- Test 1, "sends one signed delivery when a note is published, and none for a draft or a second publish":
  - An editor (`authenticateAsRole('editor')`) creates a note, and `received()` is empty.
  - Publishing returns 200 and produces exactly one delivery. That delivery is signed, has type `note.published`, and its `body.data` equals `{ noteId, title }`, so no account id is included.
  - A second publish returns 409 and the delivery count stays at 1.
- Test 2, "sends the same delivery when a content integration creates and publishes the note by key": it uses an API key from `credentialHolding(['create:Note', 'update:Note'])` as a `Bearer` token to create and publish the note. It asserts the same single, signed delivery with data `{ noteId, title }`.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to prepare the test database.
- `tests/support/contract.ts`: imported for its side effects (`@tests/contract`).
- `tests/support/http.ts`: provides `api()` (the request client), `authenticateAs` and `authenticateAsRole`, which return bearer headers.
- `tests/support/body-of.ts`: `bodyOf` parses responses against the `CreateNote201Response` and `CreateWebhookSubscription201Response` schemas.
- `tests/support/webhook-receiver.ts`: `startWebhookReceiver` and the `WebhookReceiver` type give the local endpoint, with `url`, `stop()` and `received([secrets])`.
- `tests/support/drain.ts`: `drain('sweep:webhook-retries')` runs the delivery sweep before deliveries are inspected.
- `tests/support/credentials.ts`: `credentialHolding` creates an API key with the given permissions.
- `tests/support/api.ts`: listed as a graph neighbor, but this file does not import it directly.

## Notes
- Deliveries are only visible after the `sweep:webhook-retries` drain, so every assertion goes through `received()`. Checking the receiver directly would miss them.
- The API-key test grants only `create:Note` and `update:Note`, and publishing is done with the key as well.
