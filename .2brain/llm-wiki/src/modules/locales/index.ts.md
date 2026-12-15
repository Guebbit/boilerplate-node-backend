---
source: src/modules/locales/index.ts
source_sha256: 08e4b800c99f8630439bc0925c269e5e8417bda3d1f2ad3e3ae1009275a2a77b
context_sha256: ae14d444058952d2d504d037671da569ee8e72ec56048d0c21622e5b08e06b0a
generated_at: 2026-12-14T11:52:42.833856+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/index.ts

## Purpose
Public barrel for the `locales` module. It is the only surface that sibling modules may import. It re-exports the module's service API and its model types, and nothing else.

## Key elements
- `export * from './services'`: re-exports everything the services barrel exposes. The header comment says `localeService` is the only name outside `services/` that anything imports.
- `export type * from './model'`: re-exports the model as types only, so no runtime values come through this path.

## Relationships
- `./services` (`src/modules/locales/services/index.ts`): the source of the runtime exports. This folder's own barrel decides what is public, so there is no second, looser export list beside it.
- `./model` (`src/modules/locales/model.ts`): the source of the type-only exports.
- `src/modules/notes/tests/integration/translations.test.ts`: a graph neighbor from another module, which is the kind of consumer this barrel serves. The file content doesn't show what the test imports.

## Notes
- `deriveBaseLanguage` is deliberately kept internal. The header says nothing outside the module resolves a language tag, so don't export it from here.
- The header links to `docs/modules/locales.md#its-neighbourhood` and `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`. The second one covers the barrel rule.
- Sibling modules should import from this barrel and not from deeper paths.
