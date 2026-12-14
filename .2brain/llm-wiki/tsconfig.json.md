---
source: tsconfig.json
source_sha256: 11def9a558baa0a341421ee10741089f84c38d4eb100ff06dabbb6e52c21183d
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:35:28.283236+00:00
model: claude-code:claude-sonnet-5-5
---

# tsconfig.json

## Purpose
TypeScript compiler configuration for the project. It sets language/module targets, strict type checking, and path aliases for the main source areas, and declares which files belong to the TypeScript program. Because `noEmit` is on, it is used for type checking and editor tooling only, not for producing build output.

## Key elements
- **Language/module settings**: `target: ES6`, `lib: ["ES2023"]`, `module: es2020`, `moduleResolution: bundler`.
- **Strictness and interop**: `strict: true`, `esModuleInterop`, `skipLibCheck`, `forceConsistentCasingInFileNames`, `verbatimModuleSyntax` (type-only imports must use `import type`), `resolveJsonModule`.
- **Emit options**: `noEmit: true`, `composite: true`, `sourceMap: true`, `outDir: ./dist`.
- **`paths` aliases**:
  - `@types` → `./src/types`
  - `@api/*` → `./api.generated/*`
  - `@tests/*` → `./tests/support/*`
  - `@app/*`, `@infrastructure/*`, `@kernel/*`, `@modules/*`, `@domain-primitives/*` → the matching folders under `./src/`
  - `@scenarios/*` → `./scenarios/*`
- **`types` / `typeRoots`**: globals from `node` and `jest`; type roots are `./src/types` and `./node_modules/@types`.
- **`noPropertyAccessFromIndexSignature: false`**: allows dot access on index-signature properties.
- **`include`**: `api.generated`, `src` (`.ts` and `.json`), `tests`, `scenarios` (`.ts` and `.json`), `scripts`, `k8s`, `shared/contracts/*.ts`, `shared/locales/*.json`, and `package.json`.
- **`exclude`**: `node_modules`.

## Relationships
No graph neighbors are listed, so no file-level dependencies are recorded for this file. It is read by the TypeScript compiler and editors. Any other tool that honors `paths` would need matching alias configuration.

## Notes
- `paths` has no `baseUrl`, so the aliases resolve relative to this file's location.
- `@types` is an exact alias with no wildcard, unlike the others.
- `composite: true` with `noEmit: true` is an unusual pairing, and `composite` normally requires every file to be matched by `include`.
- `target` is `ES6` while `lib` is `ES2023`, so newer library APIs type-check but are not downleveled.
- Including `package.json` and the JSON globs works together with `resolveJsonModule`.
