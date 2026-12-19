---
source: scripts/docs/generate-module-graph.ts
source_sha256: ee4478a5bb6011eef26b0686af1bf299e8cdc5eb9b83cb3fb3bba5ee2bdd85b5
context_sha256: 5e4df154aced267851561b7bb3d225577b6b9d10be98e3e3281d839f3c5f70bc
generated_at: 2026-12-19T04:30:06.877282+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-graph.ts

## Purpose
A `tsx` script that generates the module dependency graph and the grouped module list in `docs/modules/start.md`. It also generates one neighbourhood diagram per module page. The output comes from the real import graph (via `dependency-cruiser`, the same tool behind `npm run check:architecture`) and from `onDomainEvent` subscriptions, so the diagrams can't drift from the code. With `--check` it only verifies that the generated blocks are current instead of rewriting them. The header says this check runs in `complete`.

## Key elements
- `checkOnly` – `hasFlag('check')`; verify instead of write.
- `PAGE`, `START`/`END`, `LIST_START`/`LIST_END` – the index page `docs/modules/start.md` and the HTML-comment markers around the graph block and the module-list block. Only text between markers is replaced.
- `EventEdge` – `{ owner, subscriber, event }` for a cross-module domain event.
- `Target` – a generated block (`file`, `start`, `end`, `body`) resolved before anything is written.
- `DESCRIPTORS` / `SUBDOMAIN` – module descriptors read from `src/modules`, and a map of module name to its subdomain (the `subdomain` field of each module's descriptor). Modules with no descriptor are left out of the map.
- `readEdges()` – runs `npx depcruise src/modules` with `--include-only ^src/modules/`, `--exclude /tests/` and `--collapse ^src/modules/[^/]+`, and mermaid output. It parses the output into sorted module→module edges and drops `modules.ts`, the registry.
- `nodeId()` – turns a module name into a valid Mermaid id (`-` becomes `_`).
- `eventName()` – looks up the wire name of an event constant in the owner's `events.ts`, falling back to the constant name.
- `moduleSourceFiles()` – lists a module's tracked `.ts` files from `git ls-files`, excluding tests, with `module.ts` first.
- `readEventEdgesInFile()` – finds `onDomainEvent(CONST` calls in one file. It resolves the owner from `import {…} from '@modules/<owner>'`, and skips self-subscriptions and unresolved owners.
- `readEventEdges()` – collects event edges across all modules in `SUBDOMAIN` and sorts them.
- `renderNeighbourhood()` – builds the per-module Mermaid `flowchart LR`. Solid arrows are imports and dotted arrows are events. Nodes are coloured by subdomain (`core`, `supporting`, `generic`) and the module itself gets a `centre` class. A module with no neighbours gets a sentence instead of a diagram.
- `render()` – builds the whole-repo `flowchart TD` from import edges only. It declares all modules, colours connected ones by subdomain, and tracks isolated ones separately.

The rest of the file isn't shown, so the final assembly and writing steps aren't described here.

## Relationships
- `../cli` – `hasFlag` supplies the `--check` flag.
- `../fail-script` – `failScript` is imported to report failures.
- `../modules-on-disk` – supplies `MODULES_ROOT` (where descriptors are read) and `REPO_ROOT` (aliased `ROOT`).
- `./module-descriptor` – `readAllModuleDescriptors` and the `ModuleDescriptor` type give each module's subdomain.
- `./marker-block` – `applyMarkerBlocks` replaces the content between markers in the docs pages.
- `./module-catalog` – `readCatalog` and `renderModuleList` produce the grouped module list.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbour, but the visible code shows no direct interaction with it.

## Notes
- Event edges are deliberately left out of the index graph. The prose around it argues the graph is imports-only. Only the per-module neighbourhoods show them.
- Event edges point owner→subscriber, the opposite of the import direction, because the subscriber imports the owner's constant.
- Test files are excluded everywhere (`--exclude /tests/` and the `/tests/` filter in `moduleSourceFiles`), so specs don't inflate the graph.
- Subscriptions are found by regex on source text. This only works for the shape `onDomainEvent(CONST, …)` with `CONST` imported from a sibling's `@modules/…` barrel.
- The subscription may live in any of a module's own files (for example via `subscribe:`), not only `module.ts`, so all tracked `.ts` files are scanned.
- Hand-written prose around the markers is never modified.
