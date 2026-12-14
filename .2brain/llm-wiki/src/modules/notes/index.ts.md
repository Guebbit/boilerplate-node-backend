---
source: src/modules/notes/index.ts
source_sha256: 4820cbc82b39458c5510268ca3623c03985d6bd47b175150701f5db91e5ff692
context_sha256: 41f47bc514aa541091363f3edf1ec44ff000da115c68a61b57b9466d66e73f26
generated_at: 2026-12-14T08:13:59.193554+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/index.ts

## Purpose
Public barrel of the `notes` module. It is the only surface sibling modules may import from, and it re-exports the note service, its domain rules, and the publish event, plus the model's types.

## Key elements
- `export * from './services'`: the note service(s).
- `export * from './domain'`: domain rules.
- `export * from './events'`: events, including the publish event.
- `export type * from './model'`: the model's **types only**, with no runtime value.

## Relationships
- `src/modules/notes/services/index.ts`, `src/modules/notes/domain/index.ts` and `src/modules/notes/events.ts` are re-exported in full.
- `src/modules/notes/model.ts` is re-exported type-only, so its runtime value is not exposed.

## Notes
- Per the file's doc comment, a barrel must never export a repository, the model's runtime value, a wiring file or `factories.ts`. Sibling modules must not import around the barrel.
- The doc comment points to `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel` for the rationale.
- The file contains no logic, only re-exports.
