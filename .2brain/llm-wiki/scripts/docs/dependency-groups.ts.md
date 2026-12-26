---
source: scripts/docs/dependency-groups.ts
source_sha256: 2d8c1e2f4d6b130070d631eff04af98fdfe4ab6d0fdada0a9cf5e32560ef8e43
context_sha256: 13284e95a708187dfbfeb85b2b8eee1dc709608b99af0c0d93733832119490b1
generated_at: 2026-12-24T23:32:09.683022+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/dependency-groups.ts

## Purpose
Holds the hand-maintained half of `docs/reference/package-dependencies.md`. It maps packages to families, with a purpose line and a docs link for each family. Which packages exist and which modules import them are derived by `generate-dependency-map.ts`, so they are not listed here.

## Key elements
- `DependencyGroup` is an interface with four fields:
  - `name`: the group's heading in the generated table.
  - `purpose`: a one-line description of what the packages are for.
  - `readMore`: a docs link, or `—` when there is none.
  - `match`: exact package names or `prefix*` globs.
- `RUNTIME_GROUPS` lists the families for code that runs in production at request time:
  - HTTP core
  - Security and auth
  - Persistence
  - Cache and messaging
  - Email, rendering, media
  - Observability
  - i18n
  - Declared config
- `DEV_GROUPS` lists the build, lint, test and docs tooling families, which are never shipped:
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
- `matchesGroup(packageName, patterns)` returns true if the name equals a pattern exactly. It also returns true if the pattern ends in `*` and the name starts with the text before the `*`.

## Relationships
- `generate-dependency-map.ts` is the consumer. Its header names it as the generator that derives the rest of the page. The generator reads these group lists and `matchesGroup`. This file's comments say how unmatched packages are handled:
  - A package that matches no group and is imported by more than one module goes to the page's "Ungrouped" table. Nothing fails.
  - A package that matches no group and is imported by exactly one module is listed under that module instead.

## Notes
- Only a trailing `*` is supported as a glob (for example `@opentelemetry/*` and `@types/*`). It is a plain prefix match, not a general glob.
- Many `purpose` strings record why a package is present. Examples are `mongodb` being imported only as a type, and `tsx` being used in production.
- Adding a package to a group here changes how the generated page is categorised. It does not change any dependency.
- The file has a `#!/usr/bin/env tsx` shebang, but it only exports data and a helper and has no executable logic.
