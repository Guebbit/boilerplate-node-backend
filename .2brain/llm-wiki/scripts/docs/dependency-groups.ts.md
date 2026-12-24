---
source: scripts/docs/dependency-groups.ts
source_sha256: 04178e29d4e1aa9056e783419bdd8ba30c67ccb218a85ebb55acb155c41e49ef
context_sha256: 13284e95a708187dfbfeb85b2b8eee1dc709608b99af0c0d93733832119490b1
generated_at: 2026-12-24T04:17:29.396158+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/dependency-groups.ts

## Purpose
Holds the hand-maintained half of `docs/reference/package-dependencies.md`: which family each package belongs to, and why. The rest of that page (which packages exist and which modules import them) is derived by `generate-dependency-map.ts`. Keeping it out of this file means it can't drift.

## Key elements
- `DependencyGroup` (interface): one family, with `name` (table heading), `purpose` (one line), `readMore` (docs link or `—`), and `match` (exact package names or `prefix*` globs).
- `RUNTIME_GROUPS`: families for code that runs at request time in production. They are HTTP core, Security and auth, Persistence, Cache and messaging, Email/rendering/media, Observability, i18n, and Declared config (YAML).
- `DEV_GROUPS`: families for build, lint, test, and docs tooling that is never shipped. They are TypeScript toolchain, Type definitions, Testing, Deeper testing, Linting and formatting, Architecture, CI workflow check, Licence check, Code-shape audit, Commit hygiene, Contracts and codegen, Docs site, and Maintenance.
- `matchesGroup(packageName, patterns)`: returns true if the name equals a pattern exactly. A pattern ending in `*` instead matches as a prefix, so `@types/*` matches any name starting with `@types/`.

## Relationships
- `generate-dependency-map.ts` is the consumer named in the header comment. It derives packages and importers, and this file supplies the grouping and the `purpose`/`readMore` text. `matchesGroup` is the matching primitive for that lookup.
- Per the header comment, a package that matches no group and is imported by more than one module goes to the generated page's "Ungrouped" table. A package imported by exactly one module and matching no group is listed under that module instead.

## Notes
- The only wildcard form is a trailing `*`, which is a plain prefix match. There are no other glob features.
- Ungrouped packages don't fail anything. They show up on the "Ungrouped" table, which is how a missing entry here gets noticed.
- A single-owner package is deliberately left out of these tables. Adding it would only restate ownership the generator already shows.
- Some `purpose` strings explain why an unexpected package is a runtime dependency, for example `tsx` and `mongodb` (type-only import). The Contracts group does the same for `openapi-types`.
- The file has a `#!/usr/bin/env tsx` shebang, but it only exports data and a helper.
