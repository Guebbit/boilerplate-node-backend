---
source: tests/integration/journeys/a-published-note-reaches-its-receiver.test.ts
source_sha256: c986e1013be2b4a1f6cdca8be2a1fcab210d58c05455621cb403ad9270da1f41
context_sha256: cfe961097ffb19217a19edabd0cc939e5d50c1c76c96839db18c710977a5b561
generated_at: 2026-12-14T13:10:21.596778+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/journeys/a-published-note-reaches-its-receiver.test.ts

## Purpose
An end-to-end journey test across the `notes` and `webhooks` modules. An admin subscribes an endpoint to `note.published`. An editor creates a note, which sends nothing while it is a draft. Publishing it sends exactly one signed delivery carrying only the note's id and title, with no account id. A second publish is refused and sends nothing more. It checks the chain across the two modules. Each module's own rules are tested elsewhere. The file is tagged `// requires-module: notes, webhooks`.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `receiver` / `afterEach`: holds the running `WebhookReceiver` and stops it after each case.
- The single `it(...)` case, which does the following:
  - Starts a webhook receiver and, as `admin`, POSTs `/webhooks/subscriptions` with `{ url: <receiver>/hook, eventTypes: ['note.published'] }`. It parses the response with `CreateWebhookSubscription201Response` and requires a signing `secret`.
  - Defines a local `received()` helper. It runs `drain('sweep:webhook-retries')`, then returns `endpoint.received([secret])`.
  - As an `editor`, POSTs `/notes` and parses the response with `CreateNote201Response`. It expects 0 deliveries.
  - POSTs `/notes/:id/publish` and expects 200. It then expects exactly one delivery, with `signed === true`, `type === 'note.published'` and `body.data` equal to `{ noteId, title: 'Launch day' }`.
  - Publishes again, expects 409, and expects the delivery count to stay at 1.

## Relationships
- `tests/support/contract.ts`: imported for its side effect (`@tests/contract`).
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `tests/support/http.ts`: provides `api`, `authenticateAs` and `authenticateAsRole`, which issue the HTTP requests and the admin and editor bearer tokens.
- `tests/support/body-of.ts`: provides `bodyOf`, which parses responses against the generated Zod response schemas.
- `tests/support/drain.ts`: provides `drain`, which runs the `sweep:webhook-retries` job so pending deliveries are sent before assertions.
- `tests/support/webhook-receiver.ts`: provides `startWebhookReceiver` and the `WebhookReceiver` type. It is a local endpoint that records deliveries and verifies their signatures using the subscription secret.
- `tests/support/api.ts`: listed as a graph neighbor, but this file does not import it directly. Request helpers come from `@tests/http`.

## Notes
- Deliveries are only observed after the `webhook-retries` sweep is drained, so every check goes through `received()`.
- The "no account id" assertion relies on the strict `toEqual` on `body.data`.
