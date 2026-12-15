---
source: src/modules.ts
source_sha256: c2ac95695b0e4429e96a3329a87e85e8c5e4749026e480f18192930734e2ae54
context_sha256: 2a4839da999bb75349626656d1404802dbc205ce48c8fb70a51344cefc9250f0
generated_at: 2026-12-14T11:05:46.686015+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules.ts

## Purpose
The single registry of which domain modules this build serves. It contains no module names itself: the list comes from the generated `./modules.generated`, so adding or removing a module means adding or deleting a folder under `src/modules/` and running `npm run regenerate`. It also derives a few shared views of that list for consumers.

## Key elements
- `enabledModules`, `ModuleName` — re-exported from `./modules.generated`. `enabledModules` is the ordered list of module manifests, and `ModuleName` is the type of their names.
- `servedModuleNames` — a `ReadonlySet<string>` of the enabled module names, built once. It decides whether a contract path is one this server can answer (the 405 guard and the `OPTIONS` answer), so both read the same set.
- `enabledModuleDirectories(kind)` — takes `'locales'` or `'templates'` and returns each enabled module's directory of that kind, in registry order. Modules that don't ship one are skipped.

## Relationships
- Its only import is the generated module list, the generator's output.
- The doc comments name `bootI18n` as the consumer of `enabledModuleDirectories` for `locales`, and `registerTemplateDirectories` for `templates`.
- Contract bundlers and the registry generator do not read this file. They discover modules from disk instead.
- The listed neighbors, such as `src/app.ts`, `src/app/config.ts`, `src/app/jobs.ts` and the `scripts/ops/*` scripts, are related through the dependency graph. The file's own content doesn't say how each one uses it.

## Notes
- Bundlers run before `enabledModules` can be imported, because the modules import the generated `@api/` client that the bundler produces. This is why they scan the disk instead of using this registry.
- Any break that appears after adding or removing a module is treated as real coupling worth seeing.
