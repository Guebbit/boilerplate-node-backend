---
source: scripts/docs/generate-module-graph.ts
source_sha256: c2b6cb498b730d73c2da9848f8cc120dbd9ed518d62d10d577cfd9a7bae217f7
context_sha256: b709c61cd7144d7645677ca609838dac6c543aaddd5e0ffd0ec6cf08bb190535
generated_at: 2026-12-29T05:52:58.063361+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-graph.ts

## Purpose
A `tsx` script that generates the module map and grouped module list in `docs/modules/start.md`, plus one neighbourhood diagram per module page. The diagrams come from the real import graph (`dependency-cruiser`) and from `onDomainEvent` subscriptions in source. This keeps the published graph from drifting after imports change. With `--check` it only verifies that the blocks are current and fails if they diverge. The header says this runs in `complete`.

## Key elements
- `checkOnly`: `hasFlag('check')`. Switches the script from rewriting blocks to verifying them.
- `PAGE`, `START`/`END`, `LIST_START`/`LIST_END`: the index page `docs/modules/start.md` and the marker comments around the module-graph and module-list blocks.
- `EventEdge`: `{ owner, subscriber, event }`.
- `Target`: `{ file, start, end, body }`. A block and its page, resolved before anything is written.
- `DESCRIPTORS` / `SUBDOMAIN`: read with `readAllModuleDescriptors(MODULES_ROOT)`. They map each module to its `module.yaml#subdomain`. A module folder with no descriptor is left out of the map.
- `readEdges()`: runs `npx depcruise src/modules` with `--include-only ^src/modules/`, `--exclude /tests/` and `--collapse ^src/modules/[^/]+`, using mermaid output and `.dependency-cruiser.cjs`. It parses the output into sorted module→module edges and drops `modules.ts`, the registry.
- `nodeId()`: replaces `-` with `_` so names are valid mermaid identifiers.
- `eventName()`: looks up the wire name of an event constant in the owner's `events.ts`. It falls back to the constant name.
- `moduleSourceFiles()`: lists a module's tracked `.ts` files via `git ls-files`, with `module.ts` first and test files excluded.
- `readEventEdgesInFile()`: finds `onDomainEvent(CONST` calls. It resolves the owner from `import {…} from '@modules/<owner>'` and skips self-subscriptions.
- `readEventEdges()`: collects and sorts event edges across all modules in `SUBDOMAIN`.
- `renderNeighbourhood()`: builds a mermaid `flowchart LR` for one module. Solid arrows are imports and dotted arrows are events. Nodes are coloured by subdomain (`core`/`supporting`/`generic`), and the module itself is `centre`. A module with no neighbours gets a sentence instead of a diagram.
- `applyTarget()`: wraps `applyMarkerBlocks` with label `module-graph` and returns an exit code.
- `targets()`: assembles the blocks to write: the index map, then one neighbourhood per module page. It reads edges, events and the catalog (`readCatalog`). The rest of the function is not shown.

## Relationships
- `scripts/docs/module-descriptor.ts`: supplies `readAllModuleDescriptors`, `ModuleDescriptor` and `FLOORS`.
- `scripts/docs/marker-block.ts`: `applyMarkerBlocks` does the marker-delimited write or drift check.
- `scripts/docs/module-catalog.ts`: `readCatalog` and `renderModuleList` produce the grouped module list.
- `scripts/docs/module-map.ts`: `renderModuleMap` renders the index map.
- `scripts/modules-on-disk.ts`: provides `MODULES_ROOT` and `REPO_ROOT`.
- `scripts/cli.ts`: provides `hasFlag`.
- `scripts/fail-script.ts`: provides `failScript`.
- `src/modules/observability/services/stream.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are graph neighbours. The visible part of the file shows no direct interaction with either.

## Notes
- The index map is imports-only because the surrounding prose argues exactly that. Event edges appear only in the per-module diagrams.
- Tests (`/tests/`) are excluded from both the import sweep and the event scan, so spec files do not add edges.
- Event subscriptions are found by regex on `onDomainEvent(CONST, …)`, where `CONST` is imported from `@modules/<owner>`. Other forms are not detected.
- Subscriptions are scanned in all of a module's own tracked files, not only `module.ts`.
- Only content between the markers is replaced. The hand-written prose around it is never touched.
