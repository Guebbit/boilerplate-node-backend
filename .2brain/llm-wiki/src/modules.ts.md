---
source: src/modules.ts
source_sha256: c2ac95695b0e4429e96a3329a87e85e8c5e4749026e480f18192930734e2ae54
context_sha256: a1c584376a8629213c16224bf8874bd4f1eec5cef8224a1607db88e58c94c932
generated_at: 2026-12-29T05:25:45.009859+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules.ts

## Purpose
This file is the single registry of which domain modules this build serves. The module list is generated into `./modules.generated`, so this file names no module. Adding a module means creating a folder under `src/modules/` and running `npm run regenerate`. Removing one means deleting the folder and regenerating. This file re-exports the registry and derives two helpers from it.

## Key elements
- `enabledModules`, `ModuleName` (re-exported from `./modules.generated`): the generated list of enabled modules and the type of their names.
- `servedModuleNames`: a `ReadonlySet<string>` of the enabled modules' names. It is built once so that every reader sees the same set. It decides whether a contract path is one this server can answer, which backs the 405 guard and the `OPTIONS` answer.
- `enabledModuleDirectories(kind)`: takes `'locales'` or `'templates'` and returns each enabled module's directory of that kind, in registry order. Modules that ship none are skipped. It is the consumer-facing flattening of the registry. `bootI18n` uses it for `locales`, and `registerTemplateDirectories` (in `mailer.ts`) uses it for `templates`.

## Relationships
The file's own comments name `scripts/contracts/section-order.ts` and `scripts/docs/module-registry.ts`. Both find modules by reading the disk instead of importing this file. Contract bundlers run before `enabledModules` can be imported, because the modules import the generated `@api/` client that the bundler produces. The generator uses the same disk discovery.

The file content does not show how the graph neighbors use it. The neighbors are the `src/app/*` files, `src/app.ts`, and the `scripts/db`, `scripts/docs`, `scripts/ops` and `scripts/setup` files. They are linked to it through the dependency graph. Their specific usage is not visible here.

## Notes
- Do not hand-edit the module list. It is generated, and `docs/build/module-lifecycle.md` describes the add and remove workflow.
- The file says that any break after adding or removing a module is real coupling worth seeing.
- Anything that has to run before the generated client exists, such as the contract bundlers, must not import this file. It should discover modules from disk.
- See `docs/build/module-registry.md#the-one-registry-and-everything-that-reads-from-the-folder`.
