---
source: scripts/contracts/asyncapi-bundles.ts
source_sha256: b368670c3e0afea713f3b9aae4267f179d48185d4c1d9c527367dc6bb3ab8b94
context_sha256: d699a34ddf7b568a4908063e8874b8c16a86a6686adcbf67382af78536aa9da0
generated_at: 2026-12-19T04:26:50.628259+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-bundles.ts

## Purpose
Builds the realtime contract bundles by merging one whole AsyncAPI document per section. It produces two outputs from the same sources: a full bundle (every channel the service has) and a public bundle (only the channels an API client can reach). It deliberately avoids `asyncapi bundle`, which dereferences every `$ref`. That would triple the document and leave the type generator, which walks those refs to name its models, with nothing to follow. This file copies a fixed set of maps instead and refuses on a collision. It merges through the YAML AST, so each node keeps its authored quoting and style.

## Key elements
- `AsyncScope` (`'shared' | 'backend'`): selects which bundle is built. `shared` sections go into both bundles. `backend` sections are internal-only.
- `MODULE_ASYNC_ORDER`: preferred order (`observability`, `webhooks`) for modules that own a top-level AsyncAPI document. It is a preference only. Membership is discovered from disk.
- `resolveModuleAsyncSections()`: finds modules with a top-level AsyncAPI document and orders them via `orderSections`.
- `internalSections()`: finds modules with an internal AsyncAPI document and names their sections `<module>-internal`.
- `ASYNC_SECTION_ORDER`: the merge and output order. It runs module public sections, then internal sections, then `workers`, then `domain-events`.
- `SHARED_SECTIONS`: the set of public module sections, derived from disk. Everything outside it is backend-only.
- `sectionsInScope(scope)`: returns the sections a given bundle is built from.
- `asyncSectionDocument(section)`: maps a section name to its source file. `workers` and `domain-events` live under `shared/contracts/`. Internal sections and public sections live under `src/modules/<module>/`.
- `ASYNC_ROOT_DOCUMENT`: `shared/contracts/asyncapi.root.yaml`. It holds the preamble only (version, id, info, content type, tags) and no channels or servers.
- `MERGED_PATHS`: the five merged maps, in output key order: `servers`, `channels`, `operations`, `components.messages`, `components.schemas`.
- `fragmentsFor` / `marker`: the `marker` function builds the "Code generated … DO NOT EDIT" header. It lists the root file, each section document and each module fragment as sources.
- `mergeInto` / `mergeDocument`: copy map entries from a section into the target document. They throw if two sections declare the same key.
- `compiled` / `compile(scope)`: build one scope's YAML text, cached per scope for the run. `compile` reads the root document and clears the leading comment from its first key. It then merges each in-scope section, together with its fragments, and serializes the result. The visible part of the file ends mid-`compile`, so the final serialization options and exports are not shown here.

## Relationships
- `asyncapi-section-fragments.ts`: supplies `sectionFragments` and `withSectionFragments`. These add other modules' per-section AsyncAPI fragments to a section. `compile` passes `mergeDocument` into `withSectionFragments`.
- `bundle-kinds.ts`: provides the `ContractBundle` type, which is imported here.
- `section-order.ts`: provides `orderSections`, which applies the preferred order to the discovered module sections.
- `modules-on-disk.ts`: provides `REPO_ROOT`, `MODULES_ROOT` and `modulesWith`, used for path building and module discovery.
- The other neighbors (`authorization-assembly.ts`, `bundle-registry.ts`, `image-signatures.ts`, `registry.ts` and the two test files) are not visible in the shown content.

## Notes
- A key collision across sections is a hard error. The message names the key path and the second section. This prevents the loser's channel from silently vanishing from the paired frontend's generated client.
- Only the section's server, channel, operation, message and schema nodes are copied. File-level comments in section documents are dropped.
- The root file's header comment is removed from the first key, not from `doc.commentBefore`. Setting `commentBefore` on the document silently does nothing.
- Sections and servers are discovered from disk. Adding or removing a module's public or internal AsyncAPI document needs no change here.
- `domain-events` is merged last because its schemas may reference enums declared by earlier sections, and the Zod emitter declares in order.
- `lineWidth: 0` is used when serializing, so prose is not re-flowed. Re-flowing would show up as staleness in `npm run check:contracts`.
