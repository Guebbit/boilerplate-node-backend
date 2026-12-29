---
source: scripts/docs/dependency-groups.ts
source_sha256: 098e377c7f967722bb502e114d6c423f68c43973979ec2b9d7daf819c1011e0a
context_sha256: 13284e95a708187dfbfeb85b2b8eee1dc709608b99af0c0d93733832119490b1
generated_at: 2026-12-29T05:06:04.289756+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/dependency-groups.ts

## Purpose
Holds the hand-maintained half of `docs/reference/package-dependencies.md`. It records which family each npm package belongs to, why it is there, and where to read more. Which packages exist and who imports them is derived by `./generate-dependency-map.ts`, so none of that is typed here. Patterns come first (`@opentelemetry/*`, `@types/*`), then exact names.

## Key elements
- `DependencyGroup` is an interface with four fields:
  - `name`: the heading in the generated table.
  - `purpose`: a one-line description.
  - `readMore`: a docs link, or `—`.
  - `match`: package names or `prefix*` globs.
- `RUNTIME_GROUPS` lists the families of code that runs in production:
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
- `matchesGroup(packageName, patterns)` returns true if the name equals a pattern exactly. It also returns true if the pattern ends in `*` and the name starts with the text before the `*`.

## Relationships
`generate-dependency-map.ts` is the consumer. It uses these group lists, and `matchesGroup` to classify each package, when it builds the dependency page. The header comment describes this contract:
- A package that matches no group and is imported by exactly one module is deliberately left out of the groups and listed under that module instead.
- A package that matches no group and is not imported by exactly one module stops the generator.

## Notes
- To add a dependency, add it to the matching group's `match` list. Otherwise the generator fails, unless exactly one module imports it.
- Only a trailing `*` is supported as a wildcard. Anything else is compared as an exact name.
- Several `purpose` strings record why an unusual package is present, for example `mongodb` imported only as a type, and `tsx` used in production.
- The file has a `tsx` shebang, but it only exports data and a helper and does nothing when run directly.
