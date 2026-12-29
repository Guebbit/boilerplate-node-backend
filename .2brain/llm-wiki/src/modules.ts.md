---
source: src/modules.ts
source_sha256: c2ac95695b0e4429e96a3329a87e85e8c5e4749026e480f18192930734e2ae54
context_sha256: e654f2e2410f2e6884e123b052d0a2ef160e229fe3b7b8a50ceed9f0f69a0ade
generated_at: 2026-12-29T06:14:57.497139+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules.ts

## Purpose
This file is the single registry of which domain modules this build serves. The module list is generated into `./modules.generated`, so this file names no module. Adding a module means creating a folder under `src/modules/` and running `npm run regenerate`. Removing one means deleting the folder and regenerating. The file re-exports the generated list and derives two helpers from it.

## Key elements
- `enabledModules` and `ModuleName` are re-exported from `./modules.generated`.
- `servedModuleNames: ReadonlySet<string>` holds the names of the mounted modules. It decides whether a contract path is one this server can answer (the 405 guard and the `OPTIONS` answer). It is built once, so both consumers read the same set.
- `enabledModuleDirectories(kind)` takes `'locales'` or `'templates'`. It returns each enabled module's directory of that kind in registry order, skipping modules that don't ship one. Per the doc comment, `bootI18n` uses it for `locales` and `registerTemplateDirectories` (`mailer.ts`) uses it for `templates`.

## Relationships
- It imports `./modules.generated`, the generated list. Every other module reaches the registry through this file.
- The graph lists these files as related: `src/app.ts`, `src/app/boot-rendering.ts`, `config-routes.ts`, `config.ts`, `jobs.ts`, `process-boot.ts` and `routes.ts` under `src/app/`, plus scripts under `scripts/db`, `scripts/docs`, `scripts/ops` and `scripts/setup`. These are the neighbors in the dependency graph. The file content does not show what each one uses, so this page doesn't claim specifics.
- Contract bundlers do not read this file. They run before `enabledModules` can be imported, because its modules import the generated `@api/` client that the bundler produces. They discover modules from disk instead (`scripts/contracts/section-order.ts`). The generator also reads from disk (`scripts/docs/module-registry.ts`).

## Notes
- Don't hand-edit the module list. It is regenerated.
- Any break caused by adding or removing a module is treated as real coupling worth seeing, not something to paper over here.
- More detail is in `docs/build/module-registry.md` and `docs/build/module-lifecycle.md`.
