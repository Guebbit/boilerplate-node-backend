---
source: src/modules/webhooks/services/catalog.ts
source_sha256: 609a0bd7ad096ac1cedd843edbbad8c54705bf8991c5b077eac4c6e058282287
context_sha256: 567e742874e32ff698011d64e902c864521c007b8fc16eefc0f08c3ef81dec50
generated_at: 2026-12-14T12:40:10.641429+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/catalog.ts

## Purpose
Holds the public webhook event catalogue. It reads each registered module's `asyncapi.webhooks.yaml` fragment, the same fragments the public AsyncAPI contract is bundled from (`npm run contracts:bundle`). `GET /webhooks/events`, the subscribe check and the published contract therefore share one source. A module that isn't registered contributes no events.

## Key elements
- `registerWebhookCatalog(moduleNames)`: builds the in-memory catalogue once, from `onRegistered`. It reads the fragments synchronously, so requests never touch the disk.
- `listWebhookEventCatalog(caller)`: returns every event as a `WebhookEventCatalogEntry` (`name`, `description`, `actions.subscribe`). `subscribe` says whether this caller may receive the event.
- `unknownEventTypes(eventTypes)`: returns the filter names the catalogue doesn't list. It skips `*` (`ALL_EVENTS`) and returns each unknown name once, in request order.
- `unreadableEventTypes(eventTypes, caller)`: returns the catalogue events in the filter that the caller may not receive, in catalogue order. `*` expands to every catalogue event, and unknown names are skipped.
- `eventsOf(moduleName)` (private): reads `src/modules/<moduleName>/asyncapi.webhooks.yaml` if it exists, and returns no events otherwise. It maps each channel to a `CatalogEvent`.
- `assertReadRule` (private): validates each channel's `x-read-rule` at boot.
- `mayRead` (private): an event is readable if its rule is `public` or `heldRules(caller)` contains the event's rule.

## Relationships
- **`src/kernel/permissions.ts`**: `findRule` resolves and validates the declared read rule. The `PermissionRuleId` type comes from here.
- **`src/kernel/ability.ts`**: `heldRules(caller)` gives the literal set of rules a caller holds, which `mayRead` checks.
- **`src/modules/webhooks/domain/index.ts`**: supplies `ALL_EVENTS`, the `*` wildcard.
- **`src/types/index.ts`**: supplies `Caller`, `WebhookEventCatalogEntry` and `WebhookEventName`.
- **Sibling services**: the subscribe check uses `unknownEventTypes` (for the 422) and `unreadableEventTypes`. The service barrel (`src/modules/webhooks/services/index.ts`) exports the module's public functions, which `src/modules/webhooks/services/subscriptions.ts` and the event-listing route consume.
- **Tests**: `src/modules/webhooks/tests/unit/catalog.test.ts` and the integration tests (`event-read-rule`, `public-event`, `subscription-lifecycle`) exercise this behavior.

## Notes
- The catalogue is module-level state, empty until `registerWebhookCatalog` runs. Before that, every filter name counts as unknown and nothing is listed.
- Boot fails with an error if a channel's `x-read-rule` is missing or is neither `public` nor a declared tenant-scoped rule without conditions. The check on the caller is literal (`heldRules`). A rule tied to own rows (e.g. `read:Note`) would pass for every holder and gate nothing, so it is rejected.
- The module's folder name must equal its registry name (`AppModule.name`). The path is built from `src/modules/<name>`.
- Event names are cast to `WebhookEventName`. The contract's enum is filled from the same channel keys at bundle time, so the compiler can't verify the cast.
- Requiring that a subscriber hold the read rule follows the same "only what you hold" principle as API-key minting (`api-keys` `isMintable`).
