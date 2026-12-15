---
source: tests/support/mailer-templates.ts
source_sha256: 34afa24d6251c939967067730a69803ce20e2b20b9b390740eb893c0ce830890
context_sha256: e60a2c5ac25733980883ce9b952d7f6f0c3402a7c6ddc04a22377a1ce3549149
generated_at: 2026-12-14T13:27:59.292383+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/mailer-templates.ts

## Purpose
A test helper that splits the registered mail template names into those owned by the core and those owned by the shop tier. The mailer templates unit test uses it so the suite checks only core templates against its "every template has a fixture" census. That way it doesn't need any other module's builders.

## Key elements
- `templatesOf(side: 'core' | 'shop'): string[]` is the only export.
  - It reads every module descriptor from `MODULES_ROOT` and maps each module name to its tier with `tierOf`.
  - It filters `registeredTemplateNames()` by the module prefix, which is the part of the name before the first dot (names look like `<module>.<template>`).
  - `'shop'` returns templates whose module has tier `shop`. `'core'` returns all the others, including modules that have no descriptor.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: provides `registeredTemplateNames()`, the full list of collected template names.
- `scripts/docs/module-descriptor.ts`: provides `readAllModuleDescriptors` and `tierOf`, which determine each module's tier.
- `scripts/modules-on-disk.ts`: provides `MODULES_ROOT`, the directory the descriptors are read from.
- `tests/unit/infrastructure/adapters/mailer-templates.test.ts`: the consumer named in the file's header comment.
- `src/infrastructure/adapters/template-registry.ts`: a graph neighbor, but this file doesn't import it. Names reach it only through `mailer`.

## Notes
- "Core" means "not `tier:shop`", not "tier is core". A module with no descriptor, or any non-shop tier, counts as core.
- The descriptors are re-read from disk on every call, with no caching.
