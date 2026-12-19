---
source: scripts/docs/dependency-groups.ts
source_sha256: b462fdbfb60d36e860022692e5b21bc8b34f0483f5ff4f308f11007e0bb715f2
context_sha256: 13284e95a708187dfbfeb85b2b8eee1dc709608b99af0c0d93733832119490b1
generated_at: 2026-12-19T04:29:41.426630+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/dependency-groups.ts

## Purpose
This file holds the hand-maintained half of `docs/reference/package-dependencies.md`. It says which family each package belongs to and why. The generator derives everything else, meaning which packages exist and who imports each one. Typing those facts here too would let them drift.

## Key elements
- `DependencyGroup` is an interface with four fields:
  - `name` is the heading in the generated table.
  - `purpose` is a one-line description.
  - `readMore` is a link to a docs page with the reasoning.
  - `match` is a list of exact package names or `prefix*` globs.
- `RUNTIME_GROUPS` lists the families of code that runs at request time in production:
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
  - Code-shape audit
  - Commit hygiene
  - Contracts and codegen
  - Docs site
  - Maintenance
- `matchesGroup(packageName, patterns)` returns true if the name equals a pattern exactly. It also returns true if the pattern ends in `*` and the name starts with the text before the `*`.

## Relationships
- `generate-dependency-map.ts` is the consumer. By the header comment, it derives the page's package list and importer data and uses the groups defined here for the family classification.
- A package that matches no group and is imported by more than one module goes to the page's "Ungrouped" table. Nothing fails.
- A package that matches no group and is imported by exactly one module is deliberately left out of the group tables. The generator lists it under that module instead.

## Notes
- Only a trailing `*` works as a wildcard. It is a plain prefix match, not a full glob.
- Some `purpose` strings record why an unexpected package is present. Examples are `mongodb` being imported only as a type, `tsx` being used in production, and `minimatch` mirroring Stryker's glob matching.
- `readMore: '—'` marks groups that have no docs page.
- The file has a `#!/usr/bin/env tsx` shebang, but it only exports data and a helper.
