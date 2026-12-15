---
source: scripts/docs/generate-module-graph.ts
source_sha256: 51cac54e8aec73e9523615c7d99ef36212e318f7ce941fe0074a3e4c24e1c49e
context_sha256: b639627277c9b132d94d33be0fcd78610175634797a7d841a8702c22513b5c64
generated_at: 2026-12-14T10:06:47.937154+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-graph.ts

## Purpose
A `tsx` script that generates the module dependency graph and grouped module list in `docs/modules/start.md`, plus one neighbourhood diagram per module page. It reads the real import graph from `dependency-cruiser` (and domain-event subscriptions from source), so the diagrams can't drift from the code the way a hand-drawn graph would. With `--check` it only verifies the pages are up to date and fails if they diverge; this check runs in `complete`.

## Key elements
- `checkOnly`: set by `hasFlag('check')`. Verify rather than rewrite.
- `PAGE`, `START`/`END`, `LIST_START`/`LIST_END`: the index page path (`docs/modules/start.md`) and the marker comments bounding the graph block and the module-list block. Only content between markers is replaced.
- `EventEdge`: `{ owner, subscriber, event }` for one cross-module domain event.
- `Target`: a generated block (`file`, `start`, `end`, `body`) resolved before anything is written.
- `DESCRIPTORS` / `SUBDOMAIN`: module descriptors read from `MODULES_ROOT`, and a name -> `subdomain` map taken from each `module.yaml`. A module folder without a descriptor is left out, not guessed.
- `readEdges()`: runs `npx depcruise src/modules` with `--include-only ^src/modules/`, `--exclude /tests/` and `--collapse ^src/modules/[^/]+`, outputting mermaid. It parses node labels and `A-->B` lines into sorted module -> module edges, dropping `modules.ts` (the registry).
- `nodeId()`: converts module names to valid Mermaid identifiers (`-` -> `_`).
- `eventName()`: resolves an event constant to its wire name from the owner's `events.ts`, falling back to the constant name.
- `moduleSourceFiles()`: lists a module's git-tracked, non-test `.ts` files via `git ls-files`, with `module.ts` first.
- `readEventEdgesInFile()`: finds `onDomainEvent(CONST…)` calls and maps `CONST` to its owner via `import {…} from '@modules/<owner>'`. Self-subscriptions are skipped.
- `readEventEdges()`: collects event edges across all modules, sorted by owner, subscriber and event.
- `renderNeighbourhood()`: builds a per-module Mermaid `flowchart LR`, with solid arrows for imports and dotted labelled arrows for events, coloured by subdomain (core, supporting, generic) with the module itself highlighted as `centre`. A module with no neighbours gets a one-sentence note instead of a diagram.
- `render()`: builds the whole-repo `flowchart TD` from import edges only. Connected modules are grouped by subdomain and isolated ones are tracked separately. The rest of the file is not shown.

## Relationships
- `./module-descriptor`: `readAllModuleDescriptors` and `ModuleDescriptor` supply the subdomain labels.
- `./marker-block`: `applyMarkerBlocks` is imported for writing or checking the marker-delimited blocks.
- `./module-catalog`: `readCatalog` and `renderModuleList` supply the grouped module list for the `module-list` block.
- `../modules-on-disk`: provides `MODULES_ROOT` and `REPO_ROOT` (aliased `ROOT`).
- `../cli`: `hasFlag` reads the `--check` flag.
- `../fail-script`: `failScript` is imported for reporting failures.
- Other listed neighbours (`src/modules/observability/services/stream.ts`, `tests/unit/scripts/mutation/ci/waves.test.ts`) are not referenced in the visible portion of the file.

## Notes
- The index graph is deliberately imports-only, because the surrounding hand-written prose argues exactly that. Event edges appear only in per-module neighbourhoods.
- Event edges point owner -> subscriber, the opposite direction of the import edge, because the subscriber imports the owner's constant.
- Detection relies on a fixed shape: `onDomainEvent(CONST, …)` with `CONST` imported from `@modules/<sibling>` in the same file. Other subscription styles won't be found.
- Test files are excluded everywhere (`/tests/`): a spec reaching into a sibling would roughly double the edges and describe the test suite rather than the architecture.
- Requires `npx depcruise` and `git` to be available, and runs with `cwd` at the repo root.
- Prose around the markers is hand-written and never touched.
