---
source: src/modules/locales/tests/contract/api.contract.test.ts
source_sha256: 3cba7ef5f77a8709a3fd3841c0f5d821c359d81095e64e4468242c0333007e28
context_sha256: b7e9b4768ae705772ba7533ed77f36b7e6faae3c7812b77ad93c81125973322f
generated_at: 2026-12-25T00:22:27.909525+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/contract/api.contract.test.ts

## Purpose
Contract tests for the `/locales` HTTP API, covering both locale tiers: static languages deployed as files, and dynamic languages registered in the database. `openapi.yaml` can only pin the manifest's shape, because which languages are deployed is runtime state. These tests therefore also guard the tier boundary. A language existing in the database must never imply the API can answer in it.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `createEntry(bearer, tag, key, value, app = 'demo-fe')`: creates a translation entry through the real `POST /locales/:tag/apps/:app/entries` route. It throws if the status isn't 201 and returns the new entry's id.
- `tags(response)`: extracts the language tags from a manifest response.
- `describe('GET /locales')`: tests the manifest.
  - Every deployed language equals `listSupportedLocales()` and lists `demo-be`.
  - `default` and `fallback` match `getDefaultLocale()` and `getFallbackLocale()`.
  - A database-only language (`pt`) has `apps: ['demo-fe']` and `source: 'dynamic'`.
  - A language in both tiers (`it`) merges into one row with `apps: ['demo-be', 'demo-fe']` and `source: 'both'`.
  - `entryCount` and `revision` are reported.
  - Inactive languages are hidden from the public. A key holding `readAll:Locale` can see them, and a stranger can't.
  - The endpoint is public.
- `describe('GET /locales/:locale/dictionary')`: serves the API's own dictionary from deployed files.
  - The response includes the shared Italian translation keys plus extra module-contributed namespaces.
  - It returns 404 `application/problem+json` for unknown locales.
  - It still returns 404 for a database-only language.
  - Traversal-style inputs (`..%2F..%2Fpackage`, `%2Fetc%2Fpasswd`, and a locale with a file extension) return 404 and never reach the filesystem.
- `describe('GET /locales/:locale')`: reads a single language.
  - A registered language matches its row in the list.
  - The `Location` header returned by `POST /locales` resolves to the created body.
  - A static-only language such as `en` has `source: 'static'`, all `actions` false, and no `id` or `createdAt`.
  - Unknown languages return 404.
  - An inactive registered language returns 404 to visitors and 200 to staff.
- `describe('GET /locales/:locale/messages')`: serves the nested message tree for a language.
  - Dotted keys come back as nested objects.
  - The response carries a `revision`.
  - A language with no entries gets an empty `messages` object.
  - Further cases follow after the visible part of the file.

## Relationships
- `@tests/contract` is imported for its side effects and sets up the contract-test environment. `@tests/http` provides `api()` and `authenticateAs('admin')`. `@tests/credentials` provides `credentialHolding([...])` for minting an API key. `@tests/ids` provides `MISSING_ID`. `@tests/setup-test-db` provides `setupTestDb`. These resolve to the `tests/support/*` neighbors.
- `./support` supplies `createLanguage` and the `PORTUGUESE` fixture. This is the module-local helper file, `support.ts`.
- `@infrastructure/i18n` supplies `listSupportedLocales`, `getDefaultLocale`, `getFallbackLocale` and `translator`. The tests compare API output against these.
- The shared Italian locale JSON is imported directly as the expected shared dictionary half.

## Notes
- Assertions are written so that collapsing the static and dynamic tiers fails here rather than in a client.
- The module-contributed dictionary check counts namespaces not present in the shared Italian translation rather than naming modules, so it doesn't depend on which modules exist.
- The traversal test relies on the supported-locale check as the guard, because the locale is used in a filename.
- Entries are created client-side (`demo-fe`) by default.
