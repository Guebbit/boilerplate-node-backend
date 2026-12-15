---
source: scripts/docs/dependency-groups.ts
source_sha256: d623e2e46872bd9ad6a29f0f9086f068df87cdd8cf251d0c29d6f1ba5776a10f
context_sha256: 13284e95a708187dfbfeb85b2b8eee1dc709608b99af0c0d93733832119490b1
generated_at: 2026-12-14T10:06:00.804879+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/dependency-groups.ts

## Purpose
Holds the hand-maintained half of `docs/reference/package-dependencies.md`: which family each npm package belongs to, why it's there, and where to read more. Which packages exist and who imports them is derived by `generate-dependency-map.ts`, so it is deliberately not duplicated here.

## Key elements
- `DependencyGroup` (interface): `name` (table heading), `purpose` (one-line description), `readMore` (link(s) to a docs page, or `—`), and `match` (exact package names or `prefix*` globs).
- `RUNTIME_GROUPS`: families for code that runs in production. These are HTTP core, Security and auth, Persistence, Cache and messaging, Email/rendering/media, Observability, i18n, and Declared config.
- `DEV_GROUPS`: build, lint, test and docs tooling that is never shipped. These are TypeScript toolchain, Type definitions, Testing, Deeper testing, Linting and formatting, Architecture, Code-shape audit, Commit hygiene, Contracts and codegen, Docs site, and Maintenance.
- `matchesGroup(packageName, patterns)`: returns true if the name equals a pattern exactly, or, for patterns ending in `*`, starts with the pattern's prefix.

## Relationships
- `generate-dependency-map.ts` is the sibling that consumes these tables. It derives the package list and importers, then uses the groups to classify packages. The header comment states that a package matching no group and imported by more than one module appears in the page's "Ungrouped" table. A package imported by exactly one module and matching no group is listed under that module instead.

## Notes
- Only a trailing `*` is supported as a glob. `matchesGroup` does a prefix check, not a general glob match.
- Unmatched packages never cause a failure. Multi-importer ones surface on the "Ungrouped" table.
- Single-importer packages are intentionally left out of these tables.
- Many `purpose` strings record why an unexpected package is present. Examples are `mongodb` imported only as a type, and `tsx` used in production too.
- The file has a `#!/usr/bin/env tsx` shebang, but it only exports data and a helper.
