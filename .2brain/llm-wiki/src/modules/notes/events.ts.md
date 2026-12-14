---
source: src/modules/notes/events.ts
generated_at: 2026-12-14T08:13:44.945484+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/events.ts

## Purpose
Declares the domain events the notes module emits. Currently it defines only the `note.published` event name as a typed constant. The event itself is specified in `./asyncapi.domain-events.yaml`, and it is also exposed as a public webhook through `module.ts`'s `publicEvents`. The file is a template-style example. Its header says to delete it if the module announces nothing to the rest of the app.

## Key elements
- `NOTE_PUBLISHED` — the string constant `'note.published'`, checked with `satisfies DomainEventName` (imported as a type from `@kernel/events`). This makes the compiler reject the value if it isn't a registered domain event name. The `note.published` channel in `asyncapi.domain-events.yaml` is the reference for its payload.

## Relationships
- `src/kernel/events.ts` — supplies the `DomainEventName` type that `NOTE_PUBLISHED` is checked against (type-only import).
- `src/modules/notes/module.ts` — per the header comment, its `publicEvents` turns `note.published` into a public webhook.
- `src/modules/notes/services/transition.ts`, `src/modules/notes/index.ts`, and the integration and manifest tests are graph neighbors. The file content doesn't show how they use the constant.

## Notes
- Use `NOTE_PUBLISHED` instead of the raw string when referring to the event, so the name stays tied to the kernel's event-name type.
- The header links to `docs/understand/events-and-logging.md#the-domain-event-bus-and-what-it-is-not` for background on the domain event bus.
