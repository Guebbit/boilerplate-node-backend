---
source: src/app/boot-rendering.ts
source_sha256: eb54076b2cd1194277acfd80f7accbec4e3c15b0436c228fea56e98f6d19dfcd
context_sha256: ba328f9c0dab698e779232f3fe2d94e2c1e11fec9e175152fac95c057b3dc371
generated_at: 2026-12-14T07:35:31.798679+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/boot-rendering.ts

## Purpose
Boots the layer that turns keys into human-readable text: translation files, mail templates, and admin-edited copy overrides. The web app and every scheduled job call it, so a mail reads the same wherever it is built. It must run after `registerModules` (on a tier with the `locales` module, that module's `onRegistered` installs the overlay reader) and after the database connects, since the overlay is read from the database.

## Key elements
- `bootRendering(): Promise<void>` — the only export. It runs three steps in order:
  1. `bootI18n(enabledModuleDirectories('locales'))` loads translation files.
  2. `registerTemplateDirectories(enabledModuleDirectories('templates'))` registers the mail templates.
  3. `refreshLocaleOverrides()` layers the admin's edits on top.

## Relationships
- `src/modules.ts` — supplies `enabledModuleDirectories('locales' | 'templates')`, the per-module directories that are passed in.
- `src/infrastructure/i18n` (`index.ts`, with `boot.ts` and `overrides.ts` behind it) — provides `bootI18n` and `refreshLocaleOverrides`.
- `src/infrastructure/adapters/mailer.ts` — provides `registerTemplateDirectories`. `template-registry.ts` is a neighbor in the graph, but this file does not import it.
- `src/app/process-boot.ts` and `scripts/ops/prepare-job.ts` — neighbors that sit on the boot path. The file itself only says the web app and scheduled jobs boot it, and this file does not import them.

## Notes
- Order matters: the overlay patches the resources `bootI18n` just loaded, so the refresh must come last.
- `refreshLocaleOverrides` never rejects, and an empty overlay is a valid state. It is awaited only to keep the ordering.
- Modules own their copy, so deleting a module deletes its strings. `infrastructure` sits below every module and cannot discover them, so the directory paths are passed in from here.
- Reference: `docs/reference/ops.md#scheduled-jobs`.
