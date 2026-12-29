---
source: scripts/docs/dependency-groups.ts
source_sha256: 1ee5274cd8d063bd16cb19fdc3eebb544b014d887af65d54f7e0e89314d131cf
context_sha256: 13284e95a708187dfbfeb85b2b8eee1dc709608b99af0c0d93733832119490b1
generated_at: 2026-12-29T05:52:28.454375+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/dependency-groups.ts

## Purpose
Holds the hand-maintained half of `docs/reference/package-dependencies.md`. It records which family each npm package belongs to, why it's used, and where to read more. The rest of that page (which packages exist and which modules import them) is derived by `generate-dependency-map.ts`, so it is deliberately not repeated here. It is a plain data module with one helper and no side effects.

## Key elements
- `DependencyGroup` is an interface with four fields. `name` is the heading in the generated table. `purpose` is a one-line description. `readMore` is a docs link, or `—` when there is none. `match` is a list of package names or `prefix*` globs.
- `RUNTIME_GROUPS` lists the families that run at request time in production:
  - HTTP core
  - Security and auth
  - Persistence
  - Cache and messaging
  - Email, rendering, media
  - Observability
  - i18n
  - Declared config
- `DEV_GROUPS` lists the build, lint, test and docs tooling that is never shipped:
  - TypeScript toolchain
  - Type definitions
  - Testing
  - Deeper testing
  - Linting and formatting
  - Architecture
  - CI workflow check
  - Licence check
  - Code-shape audit
  - Commit hygiene
  - Contracts and codegen
  - Docs site
  - Maintenance
- `matchesGroup(packageName, patterns)` returns true if the name equals a pattern exactly. It also returns true if a pattern ends in `*` and the name starts with the text before the `*`. Only a trailing `*` is supported.

## Relationships
`scripts/docs/generate-dependency-map.ts` is the consumer, according to the header comment. It derives the package list and importers, and uses these groups to classify packages. The header says a package that matches no group here and is not imported by exactly one module stops the generator.

## Notes
- **Adding a package:** a new dependency needs a `match` entry in the right group. The exception is a package imported by exactly one module. The generator lists those under the importing module, so they are left out of the groups on purpose.
- **Order:** the header says patterns come first (`@opentelemetry/*`, `@types/*`) and exact names after. Matching is by prefix or exact name only, with no other glob syntax.
- **Runtime or dev placement:** some tooling sits in runtime groups on purpose. For example, `tsx` is in HTTP core because it runs the TS entrypoints in production too.
- **Shebang:** the file starts with `#!/usr/bin/env tsx`, but it only exports data and a helper.
- **Purpose strings:** several are long and explain why a package is present. Examples are `mongodb` being imported only as a type, and `openapi-types` being shared by the bundler steps.
