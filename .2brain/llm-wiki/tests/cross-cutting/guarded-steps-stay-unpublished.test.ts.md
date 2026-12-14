---
source: tests/cross-cutting/guarded-steps-stay-unpublished.test.ts
source_sha256: 3c89f051ae218c6d6a18ab7748a1a5d56eb08b2f4452ea36c24eed52a41546f0
context_sha256: 61d2c09f51fb79212d29bbce5b123b25044cfa8653c9773c75df03b35dc42a64
generated_at: 2026-12-14T08:29:10.243599+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/guarded-steps-stay-unpublished.test.ts

## Purpose
A cross-cutting test that enforces one rule: a declaration tagged TSDoc `@internal` (a "step" that runs behind a guarded function such as `settlePayment` behind `confirmPayment`) must never be reachable through a module's barrel (`src/modules/<name>/index.ts`). It uses the TypeScript compiler API to follow `export *` chains, renamed re-exports and object literals that bundle functions. Marking steps with `@internal` is a manual convention, since tools can't tell a step from a door by its shape. Finding untagged steps is left to `scripts/audit/reachability/SKILL.md`.

## Key elements
- `ROOT`, `MODULES`, `barrels`: repo root, `src/modules`, and each module's existing `index.ts`.
- `compilerOptions`: read from the repo's `tsconfig.json` (so path aliases resolve), with `noEmit: true`.
- `isTaggedInternal(declaration)`: true if the declaration has an `@internal` JSDoc tag.
- `guardOver(program)`: builds the guard for a given program and returns `{ checker, target, leaksOf }`. Its inner helpers:
  - `target`: resolves aliases to the final symbol.
  - `referencedSymbol`: finds the symbol behind an object property value. It handles an identifier, a member access (`steps.step`), and an arrow or function expression that only forwards to a call, with an expression body or a single braced `return`. Wrappers that do anything else are treated as doors and not followed.
  - `spreadSymbols`: the exports of a namespace import, or the members of an object, for `...spread`.
  - `bundledSymbols`: symbols that a `const x = { … }` object literal bundles by reference.
  - `leaksOf(barrel, module)`: lists `module: name` for direct `@internal` exports and `module: export.prop` for bundled ones. It throws if the barrel has no module symbol.
- `program` and `leaksOf`: the guard over the real barrels.
- `KNOWN_STEPS`: `account` steps `linkProviderToSignedInAccount` and `loginOrCreateFromOAuth`, kept only if `isDeployed(module)`.
- `taggedSteps()`: names of all `@internal` top-level variable or function declarations under `src/modules`.
- `FIXTURE` and `fixtureGuard`: an in-memory two-file barrel, served through a patched compiler host, used as a canary.

## Tests
1. Canary: `taggedSteps()` contains `KNOWN_STEPS`, so the tag is still being read.
2. Canary: the fixture yields exactly `byBracedForwarder.run`, `byForwarder.run`, `byMember.run`, `byName.step` and `bySpread.step`. `aGuardedDoor`, a wrapper that does more than forward, is not flagged.
3. The real check: `leaksOf` over every barrel returns `[]`.

## Relationships
- `@tests/paths` (`tests/support/paths.ts`): supplies `isDeployed`, which filters `KNOWN_STEPS` to modules that are deployed.
- `scripts/scaffold/templates-code.ts` and `tests/unit/infrastructure/runtime/span-scrub.test.ts` are graph neighbors. The file shows no direct import or call involving either.

## Notes
- The fixture lives at the virtual path `/fixture`. The compiler host's `directoryExists`, `fileExists`, `readFile` and `getSourceFile` are overridden so module resolution works for it.
- The test uses the global `describe`/`it`/`expect` (no imports for them) and `Array.prototype.toSorted`.
