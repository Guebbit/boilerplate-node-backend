---
source: tsconfig.jest.json
generated_at: 2026-12-14T14:20:09.949986+00:00
model: claude-code:claude-sonnet-5-5
---

# tsconfig.jest.json

## Purpose
A TypeScript config used only when running tests with ts-jest. It extends the main base config and overrides three compiler options so that test files can import the app (for example `src/app.ts`) under jest's CommonJS VM.

## Key elements
- `extends`: inherits all base compiler options from the project's main `tsconfig.json`.
- `module: node16` and `moduleResolution: node16`: needed because the app imports subpath exports such as `@opentelemetry/semantic-conventions/incubating`, which only `node16` resolution understands. Without this, `src/app.ts` cannot be imported by a test.
- `verbatimModuleSyntax: false`: turns off the requirement that type-only imports be marked. The app is written for a bundler-style resolver that enforces this, but ts-jest transpiles per file and does not need it.

## Relationships
None of this file's graph neighbors are known. Its only visible dependency is the `extends` reference to the base `tsconfig.json`. The comments also mention a jest configuration that suppresses a ts-jest warning, and a pre-commit hook that runs the unit suite. This file's own content does not show how jest is pointed at it.

## Notes
- Do not add `isolatedModules: true`, even though ts-jest warns that a hybrid module kind wants it. With it, ts-jest stops downlevelling `await import(...)` to `require`, and dynamic imports in unit tests then fail under jest's CJS VM.
- The warning is deliberately suppressed in the jest configuration. Left unsuppressed, it prints a banner (58 lines of output) for each test file on every commit.
- The file uses `//` comments, so it is JSONC rather than strict JSON.
