---
source: tests/support/setup.ts
source_sha256: cbe0e2ed1cf9543a5543a16f70187e20cc08ad903c8d20b0deed8dccec7d0bd4
context_sha256: 041370cf70e51bbe3315b83611e99386af27e2c43a8636f42762723269eccd86
generated_at: 2026-12-29T06:45:45.747065+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup.ts

## Purpose
Global Jest bootstrap, used as `setupFiles`, so it runs once per worker before any test module is imported. Several modules read their configuration at import time (for example `rate-limit.ts` builds its limiters when first imported, and i18n resources must be loaded before zod message thunks evaluate). A `beforeAll` would run too late for them. It mirrors the boot wiring in `app.ts` for the test environment. It deliberately starts no database, because Mongo is set up per suite through `setupTestDb()`.

## Key elements
- `import './setup-environment'`: imported first, only for its side effect of writing the environment before later imports read it.
- `import '@infrastructure/runtime/mongoose-boot'`: loaded before any model, because a `bulkWrite` filter reads `strictQuery` as it was at schema build time.
- `bootI18n(...)`: loads locale dictionaries from every `<MODULES_ROOT>/<name>/locales` directory that exists, with `'en'` as the language. It is async and `setupFiles` can't await it, so a failure is rethrown as `Error('Test setup: the locale dictionaries could not be loaded.', { cause })`. That becomes an unhandled rejection, which Jest pins on the first test.
- `registerValidationMessages()`: installs the app's validation copy so zod doesn't fall back to its own English.
- `registerTemplateDirectories(...)`: registers every existing `<MODULES_ROOT>/<name>/templates` directory, so `templateFile()` can resolve names.
- `jest.mock('node:dns/promises', ...)`: keeps the rest of the real module. `resolve4` returns the public address `93.184.216.34`. `resolve6` rejects with `ENODATA`. Tests don't need a real resolver or network. A suite that needs other answers mocks the module itself.
- `registerDoubles()`: registers the production-absent doubles (fake payment provider, mail log, outbox) from `@scenarios/support/doubles/register`.

## Relationships
- `./setup-environment` (in `tests/support`): imported first so the environment is set before any other import.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported for its side effect, which configures mongoose before models load.
- `src/infrastructure/i18n/index.ts` (and `boot.ts`): `bootI18n` is imported from `@infrastructure/i18n` and called here.
- `src/infrastructure/http/validation-messages.ts`: `registerValidationMessages` is called here.
- `src/infrastructure/adapters/template-registry.ts`: `registerTemplateDirectories` is called with the per-module template directories.
- `tests/support/paths.ts`: supplies `MODULES_ROOT` (via the `@tests/paths` alias), which is used to discover module locale and template folders.

## Notes
- Module directories are globbed from disk, not taken from `enabledModules`. Importing the module registry here would load every module before any test's `jest.mock` could intercept it, which would silently un-mock repositories and services across unrelated suites.
- The template registry is imported as a leaf module, not through `@infrastructure/adapters/mailer`. The mailer also imports `nodemailer`, and loading it here would make `nodemailer` impossible to mock in test files.
- Copy that must resolve at parse time (the validation messages) is a thunk. Under Jest, i18next is already up when a module-scope `t()` runs, so eagerly resolved messages would work in tests and fail elsewhere.
- Doubles are registered here, but each one loads its dependencies lazily on first call, after a test's mocks are in place. Their registries live on `globalThis`, so they survive module resets.
