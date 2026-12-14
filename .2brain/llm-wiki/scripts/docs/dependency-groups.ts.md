---
source: scripts/docs/dependency-groups.ts
source_sha256: d8e49a034268261c3c0d29b52fb8eceb1d41c430bb19c3d378716e56c29dd766
context_sha256: 13284e95a708187dfbfeb85b2b8eee1dc709608b99af0c0d93733832119490b1
generated_at: 2026-12-14T07:16:21.262464+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/dependency-groups.ts

## Purpose
Holds the hand-maintained half of `docs/reference/package-dependencies.md`: which family each npm package belongs to, why it's there, and where to read more. The rest of that page (which packages exist, who imports them) is derived by `generate-dependency-map.ts`, so only the grouping and rationale live here to avoid drift.

## Key elements
- **`DependencyGroup`** (interface): one family, with `name` (table heading), `purpose` (one line), `readMore` (docs link markup, or `—`), and `match` (exact package names or `prefix*` globs).
- **`RUNTIME_GROUPS`**: families for code that runs in production: HTTP core, Security and auth, Persistence, Cache and messaging, Email/rendering/media, Observability, i18n, Declared config.
- **`DEV_GROUPS`**: families for tooling that is never shipped: TypeScript toolchain, Type definitions, Testing, Deeper testing, Linting and formatting, Architecture, Code-shape audit, Commit hygiene, Contracts and codegen, Docs site, Maintenance.
- **`matchesGroup(packageName, patterns)`**: returns true if the name equals a pattern exactly, or, for patterns ending in `*`, starts with the pattern minus the `*`.

## Relationships
- `generate-dependency-map.ts` is the consumer, per the header comment. It combines these groups with the dependencies it derives itself. Packages that match no group and are imported by more than one module appear in the page's "Ungrouped" table. Packages that match no group and are imported by exactly one module are listed under that module instead.

## Notes
- Matching is only exact name or trailing-`*` prefix. There are no other glob forms.
- An unmatched package never fails anything; it surfaces as "Ungrouped". Single-module packages are deliberately left out of these lists.
- Some `purpose` strings record why an unexpected package is present. For example, `mongodb` is imported only as a type, and `tsx` is used in production.
- Add new `@scope/*` families as patterns rather than listing each package.
- Despite the `#!/usr/bin/env tsx` shebang, the file only exports data and a helper and does nothing when run.
