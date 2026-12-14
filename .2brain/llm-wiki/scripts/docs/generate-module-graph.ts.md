---
source: scripts/docs/generate-module-graph.ts
generated_at: 2026-12-14T07:17:09.169737+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-graph.ts

## Purpose
A `tsx` script that generates the module dependency graph and grouped module list in `docs/modules/start.md`, plus a per-module neighbourhood diagram on each module page. It reads the real import graph from `dependency-cruiser`, and reads event subscriptions from source, so the published diagrams can't drift from the code. With `--check` it only verifies that the generated blocks are current (the header says this runs in `complete`).

## Key elements
- `checkOnly` — `hasFlag('check')`: verify instead of rewrite.
- `PAGE`, `START`/`END`, `LIST_START`/`LIST_END` — the index page path and the HTML-comment markers bounding the graph block and the module-list block. Only content between markers is replaced.
- `EventEdge` — `{ owner, subscriber, event }` for a cross-module domain event.
- `Target` — a generated block: `file`, `start`, `end`, `body`.
- `DESCRIPTORS` / `SUBDOMAIN` — read via `readAllModuleDescriptors(MODULES_ROOT)`, which reads each module's descriptor (the header describes the label as living in `module.yaml#subdomain`). `SUBDOMAIN` maps module name to subdomain, which sets node colour. Folders with no descriptor are left out of the map.
- `readEdges()` — runs `npx depcruise src/modules` with `--include-only ^src/modules/`, `--exclude /tests/`, `--collapse ^src/modules/[^/]+` and mermaid output. It parses the output into sorted module→module edges and drops `modules.ts`, the registry.
- `nodeId()` — turns `-` into `_` to make a valid Mermaid identifier.
- `eventName()` — looks up the wire name of an event constant in the owner's `events.ts`. It falls back to the constant name.
- `moduleSourceFiles()` — lists a module's tracked `.ts` files via `git ls-files`, excluding `/tests/`, with `module.ts` first.
- `readEventEdgesInFile()` — finds `onDomainEvent(CONST` calls. It resolves each owner from `import { … } from '@modules/<owner>'` and skips self-subscriptions.
- `readEventEdges()` — collects event edges across every module's files, sorted.
- `renderNeighbourhood()` — renders one module's Mermaid `flowchart LR`. Solid arrows are imports and dotted arrows are labelled events. It colours nodes by subdomain, with a distinct "centre" class for the module itself. For a module with no neighbours it returns a one-sentence note instead of a diagram.
- `render()` — renders the whole-repo `flowchart TD` from import edges only. It declares all modules, groups connected nodes by subdomain and tracks isolated ones. The rest of the file is not visible here.

## Relationships
- `../cli` — supplies `hasFlag` for `--check`.
- `../fail-script` — imports `failScript`.
- `../modules-on-disk` — supplies `MODULES_ROOT` and `REPO_ROOT` (aliased `ROOT`).
- `./module-descriptor` — supplies `readAllModuleDescriptors` and the `ModuleDescriptor` type (subdomain data).
- `./marker-block` — supplies `applyMarkerBlocks`, which writes (or checks) the marker-bounded blocks.
- `./module-catalog` — supplies `readCatalog` and `renderModuleList`, used for the grouped module list.
- `tests/unit/scripts/mutation/ci/waves.test.ts` — a graph neighbour; its interaction is not visible in the shown content.

The shown portion of the file does not show how `applyMarkerBlocks`, `readCatalog`, `renderModuleList` and `failScript` are called.

## Notes
- The index graph deliberately uses imports only, because the surrounding hand-written prose argues exactly that. The per-module diagrams add event edges, which imports can't show (the subscriber imports the constant, so the import points the opposite way from the message).
- Tests are excluded in both the depcruise sweep and the event scan. Otherwise co-located specs would roughly double the edges and describe the suite rather than the architecture.
- Event detection is regex-based. It only recognises `onDomainEvent(CONST, …)` where `CONST` is imported from `@modules/<sibling>` in a braced import.
- Subscriptions are searched in all of a module's own files, not just `module.ts`.
- `readEdges` shells out to `npx depcruise` with the repo's `.dependency-cruiser.cjs`. `moduleSourceFiles` uses `git ls-files`, so only tracked files count.
- A stray comment `/** Every module folder under src/modules. */` sits above `PAGE` with no declaration attached.
