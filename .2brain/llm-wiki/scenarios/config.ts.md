---
source: scenarios/config.ts
source_sha256: cdbb9682b41114dc8483ea60a130a61d070af94597fcdec994327a5a4d7c67d2
context_sha256: edd38a4da3929a0e859f45462fc67859f9982790afc89f53a0bcfa1c56f43cc8
generated_at: 2026-12-14T07:02:43.200714+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/config.ts

## Purpose
Defines the config slice for the seed accounts' passwords: `NODE_SEED_ADMIN_PASSWORD` and `NODE_SEED_USER_PASSWORD`. Each has a committed, public demo fallback taken from the generated personas data. It is not part of the app's boot gate. Only a script reads these values (the API client collection). They still go through the shared config layer, so a blank value counts as "unset".

## Key elements
- `seedPasswordsConfig` — config built with `defineConfig`, named `scenario-seeds`. Its shape has the two env variables above.
- `seedPasswords()` — calls `seedPasswordsConfig()` and returns `Record<'admin' | 'user', string>`. Each value is the env override, or the committed default if unset.
- `seedPassword(fallback)` — private helper that returns a `text({ default: fallback, sensitive: true })` field.

## Relationships
- `scenarios/personas-schema.ts` — supplies `personas`, whose `accounts` entries provide the default passwords used as the field fallbacks.
- `src/infrastructure/config/define.ts` — provides `defineConfig`, imported as `@infrastructure/config/define`.
- `src/infrastructure/config/fields.ts` — provides the `text` field builder, imported as `@infrastructure/config/fields`.
- `scenarios/accounts.ts` — a graph neighbor. This file does not import it, and the content shown does not reveal how the two interact.

## Notes
- The fallbacks are real demo values, not placeholders. They are public on purpose, and only the generated client collection ever sends them.
- Fields are marked `sensitive: true`, even though the defaults are committed.
