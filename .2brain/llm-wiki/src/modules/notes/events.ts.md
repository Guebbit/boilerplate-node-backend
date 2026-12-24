---
source: src/modules/notes/events.ts
source_sha256: ee19d9bc12432cc23e5083c1695f5bf30d3e618d33a660ba22e2d9ba9a21d4f3
context_sha256: 810b70c650648750ed3c3f62ca37db09c310060d15c7e96a1bb482d613cc88c3
generated_at: 2026-12-24T23:34:01.226396+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/events.ts

## Purpose
Declares the domain event names that the notes module emits. Currently this is a single event, `note.published`. The event itself is defined in `./asyncapi.domain-events.yaml`, and this file gives it a typed constant for use in code. Per the file's doc comment, `note.published` also becomes a public webhook through `publicEvents` in `module.ts`.

## Key elements
- `NOTE_PUBLISHED` — the string constant `'note.published'`. It uses `satisfies DomainEventName`, so the compiler checks it against the kernel's event-name type. The `note.published` channel in the AsyncAPI YAML documents it.

## Relationships
- `src/kernel/events.ts` — supplies the `DomainEventName` type that `NOTE_PUBLISHED` is checked against.
- `src/modules/notes/module.ts` — per the doc comment, uses the event for `publicEvents`, which exposes it as a public webhook.
- `src/modules/notes/services/transition.ts`, `src/modules/notes/index.ts` and the tests (`src/modules/notes/tests/integration/service.test.ts`, `src/modules/notes/tests/unit/manifest.test.ts`) are graph neighbors. This file doesn't show how they use it.

## Notes
- The doc comment says to delete this file if the module announces nothing to the rest of the app.
- Adding an event means declaring it in `asyncapi.domain-events.yaml` and adding a constant here. The `satisfies` clause only checks the name against `DomainEventName`.
- Background reading: `docs/understand/events-and-logging.md#the-domain-event-bus-and-what-it-is-not`.
