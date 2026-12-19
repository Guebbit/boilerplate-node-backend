---
source: tsconfig.jest.json
source_sha256: 709f364c20f0f2ba7a5a8e092b28c20c00f69975982ec6e84980b374ca839014
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T06:39:51.817831+00:00
model: claude-code:claude-sonnet-5-5
---

# tsconfig.jest.json

## Purpose
A TypeScript config used when running tests under ts-jest. It extends the base `./tsconfig.json` and overrides a few module-related options so test files can import the app (including `src/app.ts`) and run correctly in Jest's CommonJS VM.

## Key elements
- `extends: ./tsconfig.json`: inherits all base compiler settings.
- `module: "node16"` and `moduleResolution: "node16"`: needed to resolve subpath exports such as `@opentelemetry/semantic-conventions/incubating`. Without them, `src/app.ts` can't be imported by a test.
- `verbatimModuleSyntax: false`: turns off the base config's requirement that type-only imports be marked. ts-jest transpiles per file and doesn't need that guarantee.

## Relationships
No graph neighbors are listed, so no interactions with other files in the dependency graph are recorded.

## Notes
- Do not add `isolatedModules: true`, even though ts-jest warns that a hybrid module kind wants it. With it, ts-jest stops downlevelling `await import(...)` to `require`, and dynamic imports in unit tests then fail under Jest's CJS VM.
- The warning is deliberately suppressed through ts-jest's `diagnostics.ignoreCodes` setting in the Jest config. Left on, it prints about 58 lines per test file on every commit, because the unit suite now runs from the pre-commit hook.
