---
source: tests/support/setup.ts
source_sha256: cbe0e2ed1cf9543a5543a16f70187e20cc08ad903c8d20b0deed8dccec7d0bd4
context_sha256: 041370cf70e51bbe3315b83611e99386af27e2c43a8636f42762723269eccd86
generated_at: 2026-12-29T05:29:21.598687+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup.ts

## Purpose
Global Jest bootstrap, registered as `setupFiles`, so it runs once per worker before any test module is imported. It exists because several modules read their configuration at import time (rate limiters are built on first import, i18n resources must be loaded before Zod message thunks run, and mongoose's `strictQuery` is read at schema build). Setting these in a `beforeAll` would be too late. It deliberately starts no database. Mongo is set up per suite through `setupTestDb()`.

## Key elements
- **Side-effect imports** (order matters):
  - `./setup-environment` writes the environment first.
  - `@infrastructure/runtime/mongoose-boot` runs before any model loads.
- **`bootI18n(...)`** loads locale dictionaries (language `'en'`) from each `<MODULES_ROOT>/<name>/locales` directory that exists. It is async but cannot be awaited in `setupFiles`. A rejection is rethrown as an unhandled error (`"Test setup: the locale dictionaries could not be loaded."`, with `cause`), which Jest attributes to the first test.
- **`registerValidationMessages()`** installs the app's Zod validation messages, so tests don't see Zod's default English.
- **`registerTemplateDirectories(...)`** registers each module's `templates` directory (if it exists), so `templateFile()` can resolve email template names.
- **`jest.mock('node:dns/promises', ...)`** keeps the real module but stubs `resolve4` to return the public address `93.184.216.34`. It also stubs `resolve6` to reject with an `ENODATA` error. No test then needs a real resolver or network.
- **`registerDoubles()`** registers the test doubles that production lacks: the fake payment provider, and the mail log and outbox.

## Relationships
- `tests/support/setup-environment.ts`: imported first for its environment-writing side effect.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported for its side effect, so the mongoose configuration is in place before models load.
- `src/infrastructure/i18n/index.ts` (and `boot.ts`): supplies `bootI18n`.
- `src/infrastructure/http/validation-messages.ts`: supplies `registerValidationMessages`.
- `src/infrastructure/adapters/template-registry.ts`: supplies `registerTemplateDirectories`. This is imported rather than the mailer, to keep `nodemailer` mockable.
- `tests/support/paths.ts`: provides `MODULES_ROOT` (imported as `@tests/paths`), used to find module locale and template directories.
- `@scenarios/support/doubles/register`: provides `registerDoubles`.

## Notes
- The setup mirrors `app.ts`'s boot (i18n, validation messages, template directories). The module directories are globbed off disk instead of importing `enabledModules`. Importing the module registry here would load every module before any `jest.mock` could intercept it, which would silently un-mock repositories and services in unrelated suites.
- It imports the `template-registry` leaf module, not `@infrastructure/adapters/mailer`. The mailer also imports `nodemailer`, which would then be evaluated before a test file's own `jest.mock('nodemailer', …)`.
- A test file's own `jest.mock('node:dns/promises', …)` overrides the global DNS mock. Suites that need private or failing DNS answers do this.
- Copy that must resolve at parse time (the validation messages) is a thunk, because i18next is already up under Jest when module-scope `t()` runs. Eagerly resolved messages would work only in tests.
- The doubles' registries hang on `globalThis`, so they survive a test's module resets. Each double loads its dependencies lazily on first call, after the test's mocks are in place.
