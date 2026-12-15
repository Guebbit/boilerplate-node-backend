---
source: tests/support/setup.ts
source_sha256: cbe0e2ed1cf9543a5543a16f70187e20cc08ad903c8d20b0deed8dccec7d0bd4
context_sha256: 1868cc8c01012ac4265895639459324967f8adba30e83f89a9517b5f36250294
generated_at: 2026-12-14T13:32:02.062626+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup.ts

## Purpose
Global Jest bootstrap, used as `setupFiles`, so it runs once per worker before any test module is imported. Several modules read their configuration at import time (rate limiters are built when `rate-limit.ts` is first imported, and i18n resources must be loaded before any Zod message thunk runs). A `beforeAll` would be too late for these. The file deliberately sets up no database. Mongo is started per suite through `setupTestDb()`.

## Key elements
This file has no exports. It works through side effects, in this order:
- **`import './setup-environment'`** comes first and writes the environment before any later import can read it.
- **`@infrastructure/runtime/mongoose-boot`** is imported before any model loads. A `bulkWrite` filter reads `strictQuery` as it was when the schema was built.
- **`bootI18n(...)`** is called with every `<MODULES_ROOT>/<module>/locales` directory that exists on disk, and with the locale `'en'`. It is async. A rejection is rethrown as `Error('Test setup: the locale dictionaries could not be loaded.')`, with the original error as `cause`. Jest then reports it as an unhandled rejection on the first test.
- **`registerValidationMessages()`** mirrors the `app.ts` boot step. Without it, Zod would answer in its own English.
- **`registerTemplateDirectories(...)`** is called with every existing `<module>/templates` directory. Without it, `templateFile()` throws when a suite resolves an email template name.
- **`jest.mock('node:dns/promises', ...)`** keeps the real module but stubs `resolve4`, which returns `93.184.216.34`, and `resolve6`, which rejects with `ENODATA`. No test depends on a real resolver or on network access.
- **`registerDoubles()`** registers the doubles production doesn't have: the fake payment provider, the mail log and the outbox.

## Relationships
- `./setup-environment` is imported first, for its side effect only.
- `@infrastructure/runtime/mongoose-boot` is imported for its side effect, so mongoose settings are applied before any model loads.
- `@infrastructure/i18n` supplies `bootI18n`.
- `@infrastructure/http/validation-messages` supplies `registerValidationMessages`.
- `@infrastructure/adapters/template-registry` supplies `registerTemplateDirectories`. It is imported instead of the mailer so that `nodemailer` is not evaluated early.
- `@scenarios/support/doubles/register` supplies `registerDoubles`.
- `@tests/paths` (`tests/support/paths.ts`) supplies `MODULES_ROOT`. It is the base for the locale and template directory scans.

## Notes
- Locale and template directories are discovered by reading the filesystem, not by importing `enabledModules`. This runs before the test framework is installed. Importing the module registry would load every module before any `jest.mock` could intercept it, which would silently un-mock repositories and services across suites.
- Importing the mailer adapter here is avoided on purpose. It imports `nodemailer`, and doing so would make `nodemailer` un-mockable for test files that call `jest.mock('nodemailer', …)`.
- The DNS mock is only a default. A suite that needs a private or failing DNS answer can mock `node:dns/promises` itself, and the test file's own `jest.mock` wins.
- The double registries hang on `globalThis`, so they survive module resets in tests. `register.ts` loads only the registries. Each double loads its dependencies on first call, by which time a test's mocks are in place.
- Because i18next is already up by the time module-scope code runs under Jest, eagerly resolved Zod messages work in tests and only in tests. Copy that must resolve at parse time is therefore written as a thunk.
