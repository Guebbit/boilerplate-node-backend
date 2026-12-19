---
source: scripts/docs/generate-module-graph.ts
source_sha256: ee4478a5bb6011eef26b0686af1bf299e8cdc5eb9b83cb3fb3bba5ee2bdd85b5
context_sha256: b639627277c9b132d94d33be0fcd78610175634797a7d841a8702c22513b5c64
generated_at: 2026-12-19T06:04:49.728048+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-graph.ts

## Purpose
A `tsx` script that generates the module dependency graph and the grouped module list in `docs/modules/start.md`. It also generates one neighbourhood diagram per module page. The output is derived from real imports (via `dependency-cruiser`) and domain-event subscriptions, so the diagrams can't silently drift from the code. Hand-written prose around each generated block is never touched. With `--check`, the script verifies the blocks instead of rewriting them. The header says this check runs in `complete`.

## Key elements
- `checkOnly`: `hasFlag('check')`. It switches between verifying and rewriting.
- `PAGE`, `START`/`END`, `LIST_START`/`LIST_END`: the index page path and the HTML-comment markers that bound the graph block and the module-list block.
- `EventEdge`: an `{ owner, subscriber, event }` record for a domain event that one module announces and another subscribes to.
- `Target`: a generated block (`file`, `start`, `end`, `body`), resolved before anything is written.
- `DESCRIPTORS` / `SUBDOMAIN`: read from `module.yaml` through `readAllModuleDescriptors(MODULES_ROOT)`. `SUBDOMAIN` maps each module to its `subdomain` and is used for colouring. A module folder with no descriptor is left out of the map, not guessed at.
- `readEdges()`: runs `npx depcruise src/modules` through `execFileSync`. It uses `--include-only ^src/modules/`, `--exclude /tests/` and `--collapse ^src/modules/[^/]+`, with mermaid output and `.dependency-cruiser.cjs`. It parses the mermaid text into sorted module→module edges and drops `modules.ts`, the registry.
- `nodeId()`: turns `-` into `_` so a module name is a valid Mermaid identifier.
- `eventName()`: resolves an event constant to its wire name by regex over the owner's `events.ts`. It falls back to the constant name.
- `moduleSourceFiles()`: lists a module's tracked `.ts` files with `git ls-files`, skipping `/tests/` and putting `module.ts` first.
- `readEventEdgesInFile()`: finds `onDomainEvent(CONST …)` calls. It maps each constant to the sibling module it was imported from (`@modules/<owner>`) and ignores self-subscriptions.
- `readEventEdges()`: collects event edges across every file of every module in `SUBDOMAIN`, sorted by owner, subscriber, then event.
- `renderNeighbourhood(name, edges, events)`: renders a per-module Mermaid `flowchart LR`. Solid arrows are imports and dotted arrows are events. Neighbours are coloured by subdomain (`core`, `supporting`, `generic`) and the focal module is styled `centre`. A module with no neighbours gets a prose sentence instead of a diagram.
- `render(edges)`: renders the whole-repo Mermaid `flowchart TD`. It declares all modules and groups connected nodes by subdomain, with isolated modules tracked separately. The file shown to me ends partway through this function, so I can't describe the rest of it.

## Relationships
- `scripts/cli.ts`: supplies `hasFlag` for the `--check` flag.
- `scripts/fail-script.ts`: supplies `failScript`, imported for reporting failures.
- `scripts/modules-on-disk.ts`: supplies `MODULES_ROOT` and `REPO_ROOT` (aliased `ROOT`).
- `scripts/docs/module-descriptor.ts`: supplies `readAllModuleDescriptors` and the `ModuleDescriptor` type, the source of each module's subdomain.
- `scripts/docs/marker-block.ts`: supplies `applyMarkerBlocks`, which replaces the text between marker lines.
- `scripts/docs/module-catalog.ts`: supplies `readCatalog` and `renderModuleList`, used for the grouped module list.
- It shells out to `dependency-cruiser` and `git`.
- The event scan reads the source files of every module under `src/modules/*`, so files like `src/modules/observability/services/stream.ts` are candidates for subscription discovery. I can't see from the shown content whether `stream.ts` actually contains any subscription.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is linked in the graph. The shown content doesn't show any direct interaction.

## Notes
- The index graph shows imports only, deliberately, because the surrounding prose argues exactly that. Event edges appear only in the per-module neighbourhoods.
- Event-edge detection is regex-based. It only matches `onDomainEvent(CONST, …)` where `CONST` is a named import from `@modules/<owner>`.
- Subscriptions are searched in every tracked non-test `.ts` file of a module, not only `module.ts`, because a module may reach them through `subscribe:` from any of its own files.
- `/tests/` is excluded from both the import sweep and the event scan, so co-located specs don't inflate the graph.
- `execFileSync` for `depcruise` allows a 32 MiB output buffer.
