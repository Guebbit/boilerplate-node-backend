---
source: src/infrastructure/adapters/template-registry.ts
source_sha256: 0f750c7cf473270e768482d2442eb1a3a62c7bd993dcb6c5fd5d9776e56ebe67
context_sha256: 03650c02a9929a12c544ac2d4eba35c4473740bd2a81c5082a8104d1fa62110b
generated_at: 2026-12-14T07:46:22.276284+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/template-registry.ts

## Purpose
Resolves an EJS template name (e.g. `<module>.<mail-name>`) to the absolute path of its `.ejs` file. It was split out of `mailer.ts` and deliberately imports neither `ejs` nor `nodemailer`. `tests/support/setup.ts` calls it from jest's `setupFiles`, which runs before a test file's `jest.mock('nodemailer', …)` is hoisted. Importing `mailer.ts` there would load a real, un-mockable `nodemailer`.

## Key elements
- `registerTemplateDirectories(directories)`: scans each directory for `*.ejs` files and builds a name → absolute path map, with the name taken without the `.ejs` extension. The map replaces the module-level `collectedTemplates`. It throws if two directories declare the same template name.
- `templateFile(templateName)`: validates the name against `TEMPLATE_NAME` (`/^[\da-z][\d.a-z-]*$/i`, so no path separators), then returns the registered path. It throws on an invalid name or an unregistered one. This is the only place `.ejs` is tied to a name.
- `registeredTemplateNames()`: returns every collected name, so a test can render each shipped template.

## Relationships
- `src/app/boot-rendering.ts`: calls `registerTemplateDirectories` once at boot, next to `bootI18n`, with directories from `enabledModuleDirectories('templates')`. This runs before any request or queue job resolves a name.
- `src/infrastructure/adapters/mailer.ts`: resolves template names through `templateFile` when rendering. This includes the inline fallback of `enqueueEmail`, which renders in the sending process.
- `tests/support/setup.ts`: registers the template directories from jest `setupFiles`, which is the reason this file has no heavy imports.
- `tests/unit/infrastructure/adapters/mailer-templates.test.ts`, `tests/support/mailer-templates.ts`, `tests/support/fixture-mail.ts`: test-side consumers of this module's lookup. `registeredTemplateNames` exists so the mailer-templates test can walk every shipped template without a hand-maintained list.

## Notes
- The bare template name stays the wire format in RabbitMQ (`EmailJobPayload`). Only the on-disk location moved, from one shared directory into the owning module. Every process that sends mail boots the full module list, so each one builds the same map.
- Registration replaces the whole map on each call. It is not additive.
- Lookups use `Object.hasOwn`, so names like `constructor` do not resolve to inherited `Object` properties.
- The module holds state in a module-level variable. `templateFile` throws until `registerTemplateDirectories` has run with a directory containing that template.
