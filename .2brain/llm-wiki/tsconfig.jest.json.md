---
source: tsconfig.jest.json
source_sha256: 709f364c20f0f2ba7a5a8e092b28c20c00f69975982ec6e84980b374ca839014
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:35:16.236983+00:00
model: claude-code:claude-sonnet-5-5
---

# tsconfig.jest.json

## Purpose
TypeScript config used when running tests under ts-jest. It extends the main `tsconfig.json` and overrides a few module-related options so that the app's source can be loaded and transpiled inside jest's CommonJS VM.

## Key elements
- `extends: "./tsconfig.json"`: inherits all base compiler options.
- `module: "node16"` and `moduleResolution: "node16"`: needed because the app imports subpath exports (`@opentelemetry/semantic-conventions/incubating`), which only `node16` resolution understands. Without this, `src/app.ts` cannot be imported by any test.
- `verbatimModuleSyntax: false`: turns off the requirement to mark type-only imports. The app is written for a bundler-style resolver that needs this, but ts-jest transpiles per file and doesn't.

## Relationships
No graph neighbors; this file has no tracked dependencies in the dependency graph. Its comments mention other files only by reference, not as graph relationships.

## Notes
- Do not add `isolatedModules: true`, even though ts-jest warns that the hybrid module kind wants it. With it set, ts-jest stops downlevelling `await import(...)` to `require`, and the dynamic import in a unit test fails under jest's CJS VM.
- The warning is intentionally silenced elsewhere in the jest configuration. Left on, it prints about 58 lines of banner (one per test file) on every commit, since the unit suite now runs from the pre-commit hook.
- The file contains `//` comments, so it is JSONC rather than strict JSON.
