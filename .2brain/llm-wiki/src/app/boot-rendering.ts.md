---
source: src/app/boot-rendering.ts
source_sha256: eb54076b2cd1194277acfd80f7accbec4e3c15b0436c228fea56e98f6d19dfcd
context_sha256: ba328f9c0dab698e779232f3fe2d94e2c1e11fec9e175152fac95c057b3dc371
generated_at: 2026-12-14T10:25:31.974088+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/boot-rendering.ts

## Purpose
Boots everything that turns a key into human-readable text: translation files, mail templates, and admin-edited copy overrides. The web app and every scheduled job call it, so a mail reads the same wherever it is built.

## Key elements
- `bootRendering(): Promise<void>`: the only export. It runs three steps in sequence:
  1. `bootI18n(enabledModuleDirectories('locales'))` loads translation files, including those from enabled modules.
  2. `registerTemplateDirectories(enabledModuleDirectories('templates'))` registers the enabled modules' mail template directories.
  3. `refreshLocaleOverrides()` layers the admin's edits over the loaded resources.

## Relationships
- `src/modules.ts`: provides `enabledModuleDirectories`, which returns the `locales` and `templates` directories of the enabled modules. The paths are passed into the infrastructure layer, because `infrastructure` sits below modules and cannot discover them itself.
- `src/infrastructure/i18n` (`index.ts`, `boot.ts`, `overrides.ts`): `bootI18n` and `refreshLocaleOverrides` are imported from the `@infrastructure/i18n` index. The neighbor files `boot.ts` and `overrides.ts` presumably implement them.
- `src/infrastructure/adapters/mailer.ts`: provides `registerTemplateDirectories`. The graph also lists `template-registry.ts` as a neighbor, but this file does not import it directly.
- `src/app/process-boot.ts` and `scripts/ops/prepare-job.ts`: graph neighbors, likely the callers that boot the web app and scheduled jobs. The file's contents do not show the calls.

## Notes
- Order matters: the overlay patches resources that `bootI18n` just loaded, so the overrides refresh must come last.
- It must run after `registerModules` and after the database connects, since the overlay is read from the database. On a tier with the `locales` module, that module's `onRegistered` installs the overlay reader.
- `refreshLocaleOverrides` never rejects, and an empty overlay is a working state. It is awaited only to guarantee ordering.
- See `docs/reference/ops.md#scheduled-jobs`.
