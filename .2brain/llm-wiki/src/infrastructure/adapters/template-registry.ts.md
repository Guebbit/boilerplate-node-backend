---
source: src/infrastructure/adapters/template-registry.ts
source_sha256: 0f750c7cf473270e768482d2442eb1a3a62c7bd993dcb6c5fd5d9776e56ebe67
context_sha256: 33af26097cd280ec982ebd18bfa5b98cb491ce1fccab3a56c8a292db52dff950
generated_at: 2026-12-14T10:37:06.443481+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/template-registry.ts

## Purpose
Resolves an EJS template name (e.g. `<module>.<mail-name>`) to the absolute file path it renders from. It was split out of `mailer.ts` and deliberately imports neither `ejs` nor `nodemailer`. `tests/support/setup.ts` calls `registerTemplateDirectories` from jest's `setupFiles`, which runs before a test file's `jest.mock('nodemailer', …)` is hoisted. Importing `mailer.ts` there would load the real `nodemailer` and make it un-mockable.

## Key elements
- `registerTemplateDirectories(directories)` scans each directory for `*.ejs` files. It builds a name → absolute path map (name is the filename without `.ejs`) and replaces the module-level `collectedTemplates`. It throws if two directories declare the same name.
- `templateFile(templateName)` is the single place a name becomes a path. It validates the name against `TEMPLATE_NAME` (`/^[\da-z][\d.a-z-]*$/i`, so no path separators). It then looks the name up in the registry and returns the path. It throws on an invalid name or an unregistered one.
- `registeredTemplateNames()` returns every collected name. Tests use it to render each shipped template.
- `collectedTemplates` is private module state, empty until registration runs.

## Relationships
- `src/app/boot-rendering.ts`: calls `registerTemplateDirectories` at boot, next to `bootI18n`, with the directories from `enabledModuleDirectories('templates')`. It runs before any request or queue job can resolve a name.
- `src/infrastructure/adapters/mailer.ts`: the consumer of `templateFile`. Its inline fallback in `enqueueEmail` renders in the sending process, so that process needs the map too.
- `tests/support/setup.ts`: registers the template directories from jest's `setupFiles`, the reason this file has no heavy imports.
- `tests/support/mailer-templates.ts` and `tests/unit/infrastructure/adapters/mailer-templates.test.ts`: test-side users of the registry. The test file checks the registered names against a list, using `registeredTemplateNames()` to walk every shipped template.

## Notes
- Only the bare template name travels through RabbitMQ (see `EmailJobPayload`). Only the on-disk location moved, from one shared directory into the module that owns the template. Every process that builds mail boots the full module list, so each collects the same map.
- Lookups use `Object.hasOwn`, so names like `constructor` don't resolve to `Object`'s own properties.
- `.ejs` is written only in this file. The template name is also published by the demo outbox and asserted on by the paired frontend, so the engine stays a backend detail.
- Calling `registerTemplateDirectories` again replaces the whole map rather than merging into it.
