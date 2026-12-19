---
source: src/modules/notes/events.ts
generated_at: 2026-12-19T04:41:11.700533+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/events.ts

## Purpose
Declares the domain events emitted by the `notes` module as typed constants. The module doc says this is the in-module counterpart of `./asyncapi.domain-events.yaml`, where events are declared. It currently holds only the `note.published` event, which `module.ts` also exposes as a public webhook via `publicEvents`. The file's own comment says to delete it if the module announces nothing to the rest of the app.

## Key elements
- `NOTE_PUBLISHED` is the string constant `'note.published'`. It uses `satisfies DomainEventName`, so the compiler checks that the name is a valid kernel event name while the literal type is kept. It corresponds to the `note.published` channel in `asyncapi.domain-events.yaml`.

## Relationships
- `src/kernel/events.ts` supplies the `DomainEventName` type, which is imported as a type only. It is used to validate the constant.
- `src/modules/notes/module.ts` is named in the module doc as the place where the `note.published` event becomes a public webhook through `publicEvents`.
- `src/modules/notes/services/transition.ts`, `src/modules/notes/index.ts`, `src/modules/notes/tests/integration/service.test.ts` and `src/modules/notes/tests/unit/manifest.test.ts` are graph neighbors. The file content doesn't show how they use it, so check them directly for details.

## Notes
- When you add an event, declare the channel in `asyncapi.domain-events.yaml` and add a matching constant here. The doc comment ties the two together.
- See `docs/understand/events-and-logging.md#the-domain-event-bus-and-what-it-is-not` for background on the event bus.
