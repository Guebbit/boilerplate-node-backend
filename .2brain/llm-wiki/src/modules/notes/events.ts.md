---
source: src/modules/notes/events.ts
generated_at: 2026-12-14T11:59:33.260203+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/events.ts

## Purpose
Declares the domain event names the notes module emits, as typed constants. Currently it holds only `note.published`. The event itself is defined in `./asyncapi.domain-events.yaml`, and this file is the code-side handle for it. Per the file's doc comment, `module.ts`'s `publicEvents` also exposes the event as a public webhook.

## Key elements
- `NOTE_PUBLISHED` — the string constant `'note.published'`. It uses `satisfies DomainEventName`, so the compiler checks the name against the kernel's event-name type while the literal type is kept.

## Relationships
- **`src/kernel/events.ts`**: supplies the `DomainEventName` type, which this file imports as a type only.
- **`src/modules/notes/module.ts`**: per the doc comment, uses the event through `publicEvents`, which makes `note.published` a public webhook.
- **`src/modules/notes/index.ts`**, **`src/modules/notes/services/transition.ts`**, **`src/modules/notes/tests/integration/service.test.ts`** and **`src/modules/notes/tests/unit/manifest.test.ts`**: these are graph neighbors of this file. The file's content doesn't show how each one uses it.

## Notes
- The file's header describes it as the template pattern for "in any module: the domain events it emits". It says to delete the file if the module announces nothing to the rest of the app.
- The event name must match the `note.published` channel in `asyncapi.domain-events.yaml`. Nothing in this file enforces that.
- Background reading: `docs/understand/events-and-logging.md#the-domain-event-bus-and-what-it-is-not`.
