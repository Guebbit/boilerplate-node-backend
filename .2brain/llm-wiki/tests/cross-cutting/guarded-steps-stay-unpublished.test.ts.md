---
source: tests/cross-cutting/guarded-steps-stay-unpublished.test.ts
source_sha256: 3c89f051ae218c6d6a18ab7748a1a5d56eb08b2f4452ea36c24eed52a41546f0
context_sha256: 61d2c09f51fb79212d29bbce5b123b25044cfa8653c9773c75df03b35dc42a64
generated_at: 2026-12-14T12:56:19.377349+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/guarded-steps-stay-unpublished.test.ts

## Purpose
A cross-cutting test that enforces one rule: a "step" function that does a write only after a "door" function has checked scope, ownership or state must never leave its module's barrel (`src/modules/<name>/index.ts`). People mark steps by tagging the declaration with TSDoc `@internal`. This suite uses the TypeScript compiler API to check that no `@internal` declaration is reachable through any barrel. Finding untagged steps is left to `scripts/audit/reachability/SKILL.md`.

## Key elements
- `ROOT`, `MODULES`, `barrels`: the repo root, `src/modules`, and each module folder's `index.ts` that exists.
- `compilerOptions`: loaded from the repo's `tsconfig.json` with `noEmit: true`, so path aliases like `@modules/*` resolve.
- `isTaggedInternal(declaration)`: true when the declaration has an `@internal` JSDoc tag.
- `guardOver(program)`: builds the guard for a given TS program. It is a function of the program so it can run on both the real barrels and an in-memory fixture. It returns `{ checker, target, leaksOf }`.
  - `target`: follows aliases (imports and re-exports) to the symbol they finally name.
  - `referencedSymbol`: resolves a bundled value written as an identifier, a property access, or an arrow/function expression that only forwards to a call (expression body or a single braced `return`). A wrapper that does anything else is treated as a door and not followed.
  - `spreadSymbols`: expands `...spread` of a namespace import or an object's members.
  - `bundledSymbols`: finds symbols an object literal `const x = {…}` carries by reference (shorthand, `key: value`, spread).
  - `leaksOf(barrel, module)`: returns `module: name` lines for `@internal` exports, and `module: export.member` lines for `@internal` symbols bundled inside exported objects. It throws if the barrel has no module symbol.
- `program` and `leaksOf`: the guard over the real barrels.
- `KNOWN_STEPS`: `account` steps `linkProviderToSignedInAccount` and `loginOrCreateFromOAuth`, included only when `isDeployed(module)` is true.
- `taggedSteps()`: names of all top-level `@internal` variable or function declarations under `src/modules`.
- `FIXTURE` and `fixtureGuard`: a two-file in-memory barrel, served through a patched compiler host. It has one export for each way a step can be carried out, plus a guarded door that must not be flagged.

## Tests
- Canary: `taggedSteps()` contains `KNOWN_STEPS`, which shows the tag is still read.
- Canary: the fixture reports exactly `byBracedForwarder.run`, `byForwarder.run`, `byMember.run`, `byName.step` and `bySpread.step`. It does not report `aGuardedDoor`.
- Main check: `leaksOf` over every real barrel returns `[]`.

## Relationships
- `@tests/paths` (`tests/support/paths.ts`): supplies `isDeployed`, which filters `KNOWN_STEPS` to modules that are deployed.
- `scripts/scaffold/templates-code.ts` and `tests/unit/infrastructure/runtime/span-scrub.test.ts` are graph neighbors. Nothing in this file imports or references them directly.

## Notes
- The test cannot detect an untagged step. It only enforces the tag that a person adds.
- The fixture host overrides `directoryExists`, `fileExists`, `readFile` and `getSourceFile` so `/fixture/*` files resolve from memory. The `/fixture` directory override is needed because module resolution skips directories the host says are missing.
- The main check takes the module name from the first path segment of the barrel path relative to `src/modules`.
