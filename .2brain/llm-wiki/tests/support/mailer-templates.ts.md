---
source: tests/support/mailer-templates.ts
source_sha256: 34afa24d6251c939967067730a69803ce20e2b20b9b390740eb893c0ce830890
context_sha256: e60a2c5ac25733980883ce9b952d7f6f0c3402a7c6ddc04a22377a1ce3549149
generated_at: 2026-12-14T08:48:51.332808+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/mailer-templates.ts

## Purpose
Test support helper that splits the collected mail template names into those owned by the `core` and those owned by the `shop` tier. It lets the mailer-templates test enforce the "every template has a fixture" census for core templates only, without needing any other module's builders.

## Key elements
- `templatesOf(side: 'core' | 'shop'): string[]` — the only export. Reads all module descriptors, maps each module to its tier, then filters `registeredTemplateNames()`. `'shop'` returns names whose owning module is `tier:shop`. `'core'` returns every other name, including modules not found in the descriptors.

## Relationships
- `src/infrastructure/adapters/mailer.ts` — supplies `registeredTemplateNames()`, the full list of collected template names being filtered.
- `scripts/docs/module-descriptor.ts` — supplies `readAllModuleDescriptors` and `tierOf`, used to determine each module's tier.
- `scripts/modules-on-disk.ts` — supplies `MODULES_ROOT`, the directory the descriptors are read from.
- `tests/unit/infrastructure/adapters/mailer-templates.test.ts` — the consumer named in the module doc comment; it uses this helper to scope its census.
- `src/infrastructure/adapters/template-registry.ts` — a graph neighbor, but this file does not import it directly.

## Notes
- Template names are expected to be `<module>.<template>`. The owner is the part before the first dot.
- "Core" is defined by exclusion: anything whose module tier is not `'shop'`, including names whose module has no descriptor entry (its tier lookup is `undefined`).
- Descriptors are read from disk on every call; nothing is cached.
