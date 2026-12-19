---
source: scripts/docs/dependency-groups.ts
source_sha256: a48605b31e9424eba0d2e23ef11bb80938ac957f3ae087a60a7a36c814902ea1
context_sha256: 13284e95a708187dfbfeb85b2b8eee1dc709608b99af0c0d93733832119490b1
generated_at: 2026-12-19T06:04:28.977683+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/dependency-groups.ts

## Purpose
This file holds the hand-maintained half of `docs/reference/package-dependencies.md`. It records which family each package belongs to and why it's there. The generator, `generate-dependency-map.ts`, derives everything else on that page, such as which packages exist and who imports them. Keeping that data out of this file stops it from drifting.

## Key elements
- **`DependencyGroup`** is an interface with four fields. `name` is the table heading. `purpose` is a one-line description. `readMore` is a docs link, or `—` when there is none. `match` is a list of package names or `prefix*` globs.
- **`RUNTIME_GROUPS`** lists the families that run at request time in production:
  - HTTP core
  - Security and auth
  - Persistence
  - Cache and messaging
  - Email, rendering, media
  - Observability
  - i18n
  - Declared config
- **`DEV_GROUPS`** lists build, lint, test and docs tooling that is never shipped:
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
- **`matchesGroup(packageName, patterns)`** returns true if any pattern matches. A pattern ending in `*` is a prefix match, and any other pattern must equal the package name exactly.

## Relationships
- `generate-dependency-map.ts` is the consumer named in the header comment. It derives the package list and import ownership and combines them with these groups. The code in this file does not import or call the generator.
- The header comment says a package that matches no group and is imported by more than one module appears in the page's "Ungrouped" table. A package imported by exactly one module and matching no group is listed under that module instead.

## Notes
- `matchesGroup` supports only a trailing `*`, as in `@opentelemetry/*`. It does not do general glob matching.
- Unmatched packages are never an error. The comment says this is deliberate ("visible beats silent").
- To make a single-module package show up in a group's table, add it to that group's `match`. Otherwise the generator lists it under its owning module.
- Some `purpose` texts explain why an unusual package is present. Examples are `tsx` being a production dependency, and `mongodb` being imported only as a type.
- The file starts with a `#!/usr/bin/env tsx` shebang.
