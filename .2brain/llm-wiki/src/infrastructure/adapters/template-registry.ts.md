---
source: src/infrastructure/adapters/template-registry.ts
source_sha256: 0f750c7cf473270e768482d2442eb1a3a62c7bd993dcb6c5fd5d9776e56ebe67
context_sha256: e1e8fbe2e4dad95dbce788dc419daaff17a6fa97f0b2baa311ffabf347eb2b6f
generated_at: 2026-12-29T06:04:13.736381+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/template-registry.ts

## Purpose
Resolves an EJS template name to an absolute file path. It was split out of `mailer.ts` and deliberately imports neither `ejs` nor `nodemailer`. `tests/support/setup.ts` calls `registerTemplateDirectories` from jest's `setupFiles`, which runs before a test file's `jest.mock('nodemailer', …)` is hoisted. If setup imported `mailer.ts`, the real `nodemailer` would be loaded and could no longer be mocked.

## Key elements
- `registerTemplateDirectories(directories)` scans each directory for `*.ejs` files. It builds a name-to-path map (name without `.ejs`) and replaces the module-level map in one assignment.
  - It throws if two directories declare the same template name.
  - Directories are expected to come from `enabledModuleDirectories('templates')`, which collects each module's `AppModule.templates`.
- `templateFile(templateName)` returns the absolute path for a registered name.
  - It validates the name against `/^[\da-z][\d.a-z-]*$/i`, which means `<module>.<mail-name>` with letters, digits, dots and dashes. Path separators are rejected, so a name can't escape its directory.
  - It throws if the name is invalid or not registered.
  - It is the single place where a name becomes a path, and so the only place `.ejs` is written.
- `registeredTemplateNames()` returns every collected name. Tests use it to render each shipped template.

## Relationships
- `src/app/boot-rendering.ts`: calls `registerTemplateDirectories` at boot, next to `bootI18n`, before any request or queue job resolves a name.
- `src/infrastructure/adapters/mailer.ts`: resolves template names through this module, using `templateFile`. The inline fallback of `enqueueEmail` renders in the sending process, so that process needs the map too.
- `tests/support/setup.ts`: registers the template directories from jest `setupFiles`. This is why the module has no heavy imports.
- `tests/support/mailer-templates.ts`, `tests/unit/infrastructure/adapters/mailer-templates.test.ts`, `src/modules/account/tests/unit/emails.test.ts`: test-side consumers of the registry. The mailer-templates test checks the registered names against its own list.

## Notes
- The template name stays a bare filename on the wire (RabbitMQ `EmailJobPayload`). Only its on-disk location moved, from one shared directory into the module that owns it.
- Every process that builds a mail must call `registerTemplateDirectories` first. Each one boots the full module list and so collects the same map. Before registration, `templateFile` throws "not registered".
- Lookups use `Object.hasOwn`, so names like `constructor` don't resolve to inherited properties.
- Registration is a full replacement, not an append. Calling it again discards the earlier map.
