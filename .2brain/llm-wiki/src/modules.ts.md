---
source: src/modules.ts
source_sha256: c2ac95695b0e4429e96a3329a87e85e8c5e4749026e480f18192930734e2ae54
context_sha256: 110d824b2af735e19e9a22b4262de8c5d40a7905f298077dd1f032556074d8aa
generated_at: 2026-12-14T08:10:33.324898+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules.ts

## Purpose
The single registry of which domain modules this build serves. It re-exports the generated module list from `./modules.generated` and derives two helpers from it. Nothing in the file names a module. Adding or removing one means adding or deleting a folder under `src/modules/` and running `npm run regenerate`.

## Key elements
- `enabledModules`, `ModuleName`: re-exported from `./modules.generated`. They are the generated list of enabled modules and the type of their names.
- `servedModuleNames`: a `ReadonlySet<string>` of the enabled modules' `name`s, built once. It decides whether a contract path is one this server can answer (the 405 guard and the `OPTIONS` answer).
- `enabledModuleDirectories(kind)`: takes `'locales'` or `'templates'` and returns the matching manifest directory of each enabled module, in registry order. Modules that don't ship that directory are skipped. The consumers are `bootI18n` (locales) and `registerTemplateDirectories` in `mailer.ts` (templates).

## Relationships
- The graph lists many consumers, including `src/app.ts`, `src/app/*` (boot, config, jobs, routes) and the `scripts/ops/*`, `scripts/docs/*` and `scripts/setup/*` scripts. The file text only confirms that the registry exists to serve consumers like these. It does not show which export each one uses.
- Contract bundlers do not read this file. They run before `enabledModules` can be imported, because its modules import the generated `@api/` client. They discover modules from disk instead. The generator also reads the folder rather than this file.

## Notes
- Don't hand-edit the module list. It is generated.
- A break after adding or removing a module is intended to surface real coupling.
