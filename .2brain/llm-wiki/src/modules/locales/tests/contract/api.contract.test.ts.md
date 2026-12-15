---
source: src/modules/locales/tests/contract/api.contract.test.ts
source_sha256: b3973ea1e7db43e98ec06e83d42a3e8c411e9eab64582f389d93b19a95af5aef
context_sha256: b7e9b4768ae705772ba7533ed77f36b7e6faae3c7812b77ad93c81125973322f
generated_at: 2026-12-14T11:55:12.779767+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/contract/api.contract.test.ts

## Purpose
Contract tests for the `/locales` HTTP API, covering both tiers of language support: statically deployed languages (files the API can answer in) and database-registered languages (dictionaries a client may download). The manifest's shape is all `openapi.yaml` can pin, since deployed languages are runtime state. These tests exist so a change that collapses the two tiers fails here instead of in a client.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `createEntry(bearer, tag, key, value, app = 'demo-fe')`: helper that POSTs `/locales/:tag/apps/:app/entries`. It throws a descriptive error unless the status is 201, and returns the new entry id.
- `tags(response)`: helper that extracts the language tags from a manifest response.
- `describe('GET /locales')`: tests for the manifest.
  - Every deployed language matches `listSupportedLocales()` and includes `demo-be`. `default` and `fallback` match the i18n getters.
  - A database-only language (`pt`) appears with `apps: ['demo-fe']` and `source: 'dynamic'`.
  - A language in both tiers (`it`) merges into one row with `source: 'both'` and apps `['demo-be', 'demo-fe']`.
  - `entryCount` and `revision` are reported.
  - Inactive languages are hidden from anonymous callers but listed to an API key with `display:Locale`.
  - The endpoint is public.
- `describe('GET /locales/:locale/dictionary')`: serves the API's own dictionary from deployed files.
  - The response contains the shared Italian translation keys (imported from a shared locales JSON file) plus extra module-contributed namespaces.
  - It returns 404 problem+json for unknown locales.
  - It still 404s for a database-only language. This is the tier boundary stated as a test.
  - Traversal-style inputs (`..%2F..%2Fpackage`, `%2Fetc%2Fpasswd`, and a locale with a file extension) return 404.
- `describe('GET /locales/:locale')`: single-language read.
  - A registered language matches its row in the list.
  - The `Location` header returned by `POST /locales` resolves to the same body.
  - A static-only language such as `en` has `source: 'static'`, all `actions` false, and no `id` or `createdAt`.
  - Unknown languages return 404.
  - An inactive language returns 404 to visitors and 200 to staff.
- `describe('GET /locales/:locale/messages')`: serves the nested message tree a client merges, with a `revision`. A language with no entries returns an empty `{}`. The suite continues beyond what is shown here.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`): imported for side effects, which register the contract (OpenAPI) matching.
- `tests/support/http.ts`: provides `api()` and `authenticateAs('admin')`.
- `tests/support/credentials.ts`: `credentialHolding(['display:Locale'])` mints an API key secret.
- `tests/support/setup-test-db.ts`: `setupTestDb`.
- `tests/support/ids.ts`: `MISSING_ID`.
- `./support` (`src/modules/locales/tests/contract/support.ts`): `createLanguage` and the `PORTUGUESE` fixture.
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): `listSupportedLocales`, `getDefaultLocale`, `getFallbackLocale` and `translator`. These give the expected values for the manifest assertions.
- Graph neighbors with no visible interaction in the shown portion: `catalog.ts`, `context.ts`, `tests/support/api.ts`, `tests/support/routes.ts` and `root-assembly.test.ts`.

## Notes
- The tests assert behavior around the static/dynamic boundary, not just response shape. Their comments call the API's own copy availability during an outage the reason it must not come from a store.
- The locale is used in a filename, so the supported-list check doubles as the path-traversal guard. Express normalises plain `..`, so the tests use encoded attempts.
- Entries default to the client-side app `demo-fe`. The static tier's app is `demo-be`.
