---
source: src/modules/webhooks/services/catalog.ts
source_sha256: 8b7cc340256c5afc64e2c3a573ccf43bcd5287c0bcc9ab43172780663fc0fa2b
context_sha256: 567e742874e32ff698011d64e902c864521c007b8fc16eefc0f08c3ef81dec50
generated_at: 2026-12-25T00:40:14.345825+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/catalog.ts

## Purpose
Holds the public webhook event catalogue. It is built from the `asyncapi.webhooks.yaml` fragment of each registered module. The same fragment files are bundled into the public AsyncAPI contract (`npm run contracts:bundle`). `GET /webhooks/events`, the subscribe check and the contract therefore read one source. A module that is not registered adds nothing.

## Key elements
- `registerWebhookCatalog(moduleNames)`: builds the module-level `catalogue` once, from `onRegistered`. It flat-maps each module's events in registration order. Requests never touch the disk.
- `listWebhookEventCatalog(caller)`: returns `WebhookEventCatalogEntry[]`. Each entry has `name`, `description` and `actions.subscribe`, which says whether this caller may receive the event.
- `unknownEventTypes(eventTypes)`: returns the filter names the catalogue doesn't list, deduplicated and in request order. `*` (`ALL_EVENTS`) is always accepted.
- `unreadableEventTypes(eventTypes, caller)`: returns the catalogue events in the filter that the caller may not read, in catalogue order. `*` expands to every catalogue event. Unknown names are skipped.
- `eventsOf(moduleName)` (internal): reads `src/modules/<moduleName>/asyncapi.webhooks.yaml` if it exists and maps each channel to a `CatalogEvent`. A module with no fragment yields nothing.
- `assertReadRule` (internal): validates each channel's `x-read-rule` at boot.
- `mayRead` (internal): an event is readable if its rule is `public` or the caller's `heldRules` contain the rule.

## Relationships
- `@kernel/permissions`: `findRule` resolves and validates the declared read rule. `PermissionRuleId` types it.
- `@kernel/ability`: `heldRules(caller)` is the literal check behind `mayRead`. The `unreadableEventTypes` doc comment cites `mayHoldOnCredential` as the same "only what you hold" principle.
- `../domain`: supplies `ALL_EVENTS`, the `*` wildcard.
- `@types`: supplies `Caller`, `WebhookEventCatalogEntry` and `WebhookEventName`.
- `src/modules/webhooks/services/subscriptions.ts`: its subscribe validation is the "subscribe check" the module doc refers to. `unknownEventTypes` backs the 422 and `unreadableEventTypes` backs the "only what you hold" rule.
- The sibling `actions.ts`, `deliveries.ts` and `index.ts` are graph neighbors. The file content shows no direct interaction with them.
- Tests: `src/modules/webhooks/tests/unit/catalog.test.ts` plus the integration tests `event-read-rule`, `public-event` and `subscription-lifecycle`.

## Notes
- `assertReadRule` throws at boot unless `x-read-rule` is `public` or a declared tenant-scoped rule with no conditions. The check on the caller is literal, so an own-rows rule such as `read:Note` would pass for every holder and gate nothing.
- The catalogue is empty until `registerWebhookCatalog` runs. Until then the list is empty and every non-`*` event name counts as unknown.
- `eventsOf` casts channel keys to `WebhookEventName` without checking them. The contract's enum is filled from the same keys at bundle time, so the compiler can't verify the cast.
- The YAML is read synchronously, with `readFileSync` and `yaml.parse`, during registration only.
