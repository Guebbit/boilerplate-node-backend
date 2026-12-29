---
source: scripts/docs/generate-module-graph.ts
source_sha256: c2b6cb498b730d73c2da9848f8cc120dbd9ed518d62d10d577cfd9a7bae217f7
context_sha256: 9b595057fa956192e9edf088716ef96b4e18079bfe66c349fdc68e45d5882957
generated_at: 2026-12-29T05:06:35.088232+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-graph.ts

## Purpose
A `tsx` script that generates the module map and grouped module list in `docs/modules/start.md`, plus one neighbourhood diagram per module page. The diagrams are built from the real import graph (via `dependency-cruiser`) and from `onDomainEvent` subscriptions. This replaces a hand-drawn graph that would silently go stale. With `--check` it only verifies the blocks and fails if they have drifted. The header says this check runs in `complete`.

## Key elements
- `checkOnly`: set from `hasFlag('check')`. It switches between rewriting blocks and only verifying them.
- `PAGE`, `START`/`END`, `LIST_START`/`LIST_END`: the index page (`docs/modules/start.md`) and the two pairs of HTML-comment markers that bound the generated blocks.
- `EventEdge`: an `{owner, subscriber, event}` record. `Target`: a `{file, start, end, body}` record for one generated block.
- `DESCRIPTORS` / `SUBDOMAIN`: read from each module's `module.yaml` via `readAllModuleDescriptors`. A module folder with no descriptor is left out rather than guessed at.
- `readEdges()`: runs `npx depcruise src/modules` with `--include-only ^src/modules/`, `--exclude /tests/` and `--collapse` to one node per module, and `--output-type mermaid`. It parses the mermaid output into sorted module→module edges and drops `modules.ts`, the registry.
- `readEventEdges()` / `readEventEdgesInFile()`: find `onDomainEvent(CONST, …)` calls in each module's tracked `.ts` files. They resolve the owning sibling from `@modules/<owner>` imports and skip self-subscriptions. They return owner→subscriber edges.
- `moduleSourceFiles()`: lists a module's files with `git ls-files`, excluding tests and putting `module.ts` first.
- `eventName()`: looks up the event's wire name in the owner's `events.ts` (`export const X = '...'`). It falls back to the constant name.
- `nodeId()`: turns `-` into `_`, since mermaid identifiers can't contain hyphens.
- `renderNeighbourhood()`: builds a per-module mermaid `flowchart LR`. Solid arrows are imports and dotted arrows are events. Nodes are classed by subdomain (`core`, `supporting`, `generic`), and the centre module gets its own `centre` class. An isolated module gets a sentence instead of a diagram.
- `applyTarget()`: passes a `Target` to `applyMarkerBlocks`, with label `module-graph` and the `checkOnly` flag.
- `targets()`: assembles all blocks. It reads the edges, events and catalog (`readCatalog`). The rest of this function is not visible here.

## Relationships
- `scripts/cli.ts`: supplies `hasFlag` for the `--check` flag.
- `scripts/fail-script.ts`: supplies `failScript`, which is imported here.
- `scripts/modules-on-disk.ts`: supplies `MODULES_ROOT` and `REPO_ROOT` (aliased `ROOT`).
- `scripts/docs/module-descriptor.ts`: supplies `FLOORS`, `readAllModuleDescriptors` and the `ModuleDescriptor` type.
- `scripts/docs/marker-block.ts`: supplies `applyMarkerBlocks`, which does the in-place replacement or drift check.
- `scripts/docs/module-catalog.ts`: supplies `readCatalog` and `renderModuleList` for the grouped module list.
- `scripts/docs/module-map.ts`: supplies `renderModuleMap` for the index map.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: a graph neighbour only. Nothing in the visible content shows how it relates.

## Notes
- The index map shows imports only. The per-module diagrams add event edges because an import graph shows the subscriber→owner direction, not the direction the message travels.
- The sweep excludes `/tests/`. The header says including them roughly doubles the edge count and describes the test suite instead of the architecture.
- Event detection is regex-based. It assumes `onDomainEvent(CONST, …)` with `CONST` imported by name from `@modules/<owner>`.
- Only text between the markers is rewritten. The surrounding prose is hand-written and never touched.
- `readEdges` requires `npx depcruise` and `.dependency-cruiser.cjs`. `moduleSourceFiles` requires `git`, so untracked files aren't scanned.
