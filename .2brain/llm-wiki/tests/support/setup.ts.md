---
source: tests/support/setup.ts
source_sha256: cbe0e2ed1cf9543a5543a16f70187e20cc08ad903c8d20b0deed8dccec7d0bd4
context_sha256: 1868cc8c01012ac4265895639459324967f8adba30e83f89a9517b5f36250294
generated_at: 2026-12-14T08:51:38.558006+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup.ts

## Purpose
Global Jest bootstrap, used as `setupFiles`, so it runs once per worker before any test module is imported. It configures things that modules read at import time (environment, i18n resources, validation messages, template directories, DNS, test doubles). Doing this in a `beforeAll` would be too late. It deliberately does not start a database. Mongo is set up per suite through `setupTestDb()`.

## Key elements
- `import './setup-environment'`: imported first, only for its side effect of writing the environment before any other import reads it.
- `import '@infrastructure/runtime/mongoose-boot'`: loaded before any model so `strictQuery` is set when schemas are built (`bulkWrite` filters read it at schema build).
- `bootI18n(...)`: loads locale resources from every `<MODULES_ROOT>/<name>/locales` directory that exists, with `'en'` as the language. It is async but `setupFiles` cannot await. A rejection is rethrown as `Error('Test setup: the locale dictionaries could not be loaded.', { cause })`, so it surfaces as an unhandled rejection on the first test instead of the suite silently running on raw keys.
- `registerValidationMessages()`: mirrors `app.ts` boot, so Zod uses the service's messages instead of its default English.
- `registerTemplateDirectories(...)`: registers every existing `<MODULES_ROOT>/<name>/templates` directory so `templateFile()` can resolve email template names.
- `jest.mock('node:dns/promises', ...)`: keeps the real module but stubs `resolve4` to return `93.184.216.34` and `resolve6` to reject with an `ENODATA` error. This removes any dependency on a real resolver or the network.
- `registerDoubles()`: registers the doubles production doesn't have (fake payment provider, mail log and outbox).

## Relationships
- `./setup-environment` (`tests/support/setup-environment.ts`): imported first for its side effect.
- `@infrastructure/runtime/mongoose-boot` (`src/infrastructure/runtime/mongoose-boot.ts`): imported for its side effect before any model loads.
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): supplies `bootI18n`.
- `@infrastructure/http/validation-messages` (`src/infrastructure/http/validation-messages.ts`): supplies `registerValidationMessages`.
- `@infrastructure/adapters/template-registry` (`src/infrastructure/adapters/template-registry.ts`): supplies `registerTemplateDirectories`.
- `@scenarios/support/doubles/register` (`scenarios/support/doubles/register.ts`): supplies `registerDoubles`.
- `@tests/paths` (`tests/support/paths.ts`): supplies `MODULES_ROOT`, the directory that is scanned for per-module `locales` and `templates` folders.
- `src/infrastructure/i18n/boot.ts` is a graph neighbor, but this file does not import it directly.

## Notes
- Module directories are discovered by reading the disk (`readdirSync` plus `existsSync`), not by importing `enabledModules`. Importing the module registry in `setupFiles` would load every module before any `jest.mock` could intercept it, which would silently un-mock repositories and services in unrelated suites.
- Template registration imports the leaf `template-registry` module rather than the mailer adapter. The mailer also imports `nodemailer`, so importing it here would leave tests with an already-evaluated `nodemailer` that their own `jest.mock('nodemailer', …)` could not replace.
- Under Jest, i18next is ready by the time a module-scope `t()` runs, so eagerly resolved Zod messages work only in tests. Copy that must resolve at parse time (validation messages) is therefore a thunk.
- A test file's own `jest.mock('node:dns/promises')` overrides the global DNS stub. Suites that need a private or failing answer mock it themselves.
- `registerDoubles()` is called here because a test's own `jest.mock` is hoisted after this file runs. `register.ts` loads only the registries, and each double loads its dependencies on first call. The registries live on `globalThis`, so they survive module resets.
