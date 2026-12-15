---
source: tsconfig.json
source_sha256: 11def9a558baa0a341421ee10741089f84c38d4eb100ff06dabbb6e52c21183d
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T14:20:17.115762+00:00
model: claude-code:claude-sonnet-5-5
---

# tsconfig.json

## Purpose
TypeScript compiler configuration for the project. It sets the language target, strict type checking, module resolution, and path aliases, and it defines which source trees are type-checked. Emit is disabled (`noEmit`), so it is used for type checking and editor tooling rather than for producing build output.

## Key elements
- **Language/module settings**: `target: ES6`, `lib: ["ES2023"]`, `module: es2020`, `moduleResolution: bundler`.
- **Strictness**: `strict: true`, `forceConsistentCasingInFileNames`, `verbatimModuleSyntax` (type-only imports must use `import type`), and `noPropertyAccessFromIndexSignature: false`.
- **Interop**: `esModuleInterop`, `resolveJsonModule`, `skipLibCheck`.
- **Output-related**: `noEmit: true`, `composite: true`, `sourceMap: true`, `outDir: ./dist`.
- **Types**: `types: ["node", "jest"]`, `typeRoots: ["./src/types", "./node_modules/@types"]`.
- **Path aliases** (`paths`):
  - `@types` → `./src/types`
  - `@api/*` → `./api.generated/*`
  - `@tests/*` → `./tests/support/*`
  - `@app/*` → `./src/app/*`
  - `@infrastructure/*` → `./src/infrastructure/*`
  - `@kernel/*` → `./src/kernel/*`
  - `@modules/*` → `./src/modules/*`
  - `@scenarios/*` → `./scenarios/*`
  - `@domain-primitives/*` → `./src/domain-primitives/*`
- **`include`**: `api.generated/**/*.ts`, `src/**/*.ts` and `src/**/*.json`, `tests/**/*.ts`, `scenarios/**/*.ts` and `scenarios/**/*.json`, `scripts/**/*.ts`, `k8s/**/*.ts`, `shared/contracts/*.ts`, `shared/locales/*.json`, `package.json`.
- **`exclude`**: `node_modules`.

## Relationships
No graph neighbors. The file is consumed by the TypeScript compiler and editors, and its aliases are meant to be resolved in imports across the included directories.

## Notes
- `paths` only affects type checking. Any bundler or test runner (e.g. Jest, since `jest` types are enabled) needs its own matching alias configuration to resolve these imports at runtime. This file does not show whether that exists.
- `noEmit` combined with `composite` is unusual, because composite projects normally emit declarations. `outDir` has no effect while `noEmit` is on.
- `@types` is an alias for `./src/types`, and that directory is also listed in `typeRoots`.
- `package.json` is included so it can be type-checked as a JSON module, which `resolveJsonModule` allows.
- `target: ES6` is paired with `lib: ES2023`, so newer library APIs type-check but are not downleveled by the compiler.
