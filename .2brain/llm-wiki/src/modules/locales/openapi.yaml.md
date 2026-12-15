---
source: src/modules/locales/openapi.yaml
source_sha256: 5d96cb2ebc76ae97f08cb81f3a10f98ad7b1f18b7bac3a0115a5fdc29d175214
context_sha256: c300f7e1f8c3e046d37e31a5dfddbdf1d371209843d1ee15d733868e337c6774
generated_at: 2026-12-14T11:53:41.757964+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/openapi.yaml

## Purpose
OpenAPI 3.1.0 module contract (v0.1.0) for the `locales` module. It declares the module's error codes, its `Locales` tag, and the HTTP paths for supported languages and translations. The long header comments document the design: two translation tiers, "apps", and the `messages` vs `entries` naming.

## Key elements
- **`x-error-codes`**: the module's error catalogue, each code with an HTTP status and description:
  - Languages: `LOCALE_LANGUAGE_NOT_FOUND` (404), `LOCALE_LANGUAGE_EXISTS` (409), `LOCALE_LANGUAGE_IS_FALLBACK` (409), `LOCALE_LANGUAGE_ALREADY_ACTIVE` (409), `LOCALE_LANGUAGE_ALREADY_INACTIVE` (409).
  - Entry keys: `LOCALE_ENTRY_KEY_EXISTS` (409), `LOCALE_ENTRY_KEY_COLLISION` (409), `LOCALE_ENTRY_KEY_INVALID` (422).
  - Apps and entities: `LOCALE_APP_UNKNOWN` (422), `LOCALE_ENTITY_TYPE_UNKNOWN` (404), `LOCALE_ENTITY_NOT_FOUND` (404).
- **`tags`**: a single `Locales` tag, with `x-family: Core`.
- **`GET /locales`** (`listLocales`):
  - Public manifest of languages. Each row reports `apps`, `active` and `actions`.
  - Security is `{}` or `bearerAuth`. `x-cache: revalidate`; the 200 response sets `Cache-Control`.
  - Admins also see registered languages that are switched off.
  - Only callers holding `display:Locale` get `actions` flags set to `true`.
  - Returns `LocaleCapabilities`.
- **`POST /locales`** (`createLocale`):
  - Registers a language and needs `create:Locale` (bearer or API key).
  - Body is `CreateLocaleRequest`; 201 returns `Language` with a `Location` header.
  - Can return 401, 403, 409 (`LOCALE_LANGUAGE_EXISTS`) and 422.
  - `x-versioned: [post]` marks it for the bundler to add `ETag` and `Content-Location` to 2xx answers.
- **`GET /locales/apps`** (`listLocaleApps`): public list of configured apps with a `kind` of `backend` or `frontend`. Returns `LocaleApps`.
- **`GET /locales/{locale}/dictionary`**: the API's own deployed-file dictionary, for clients that get no response at all.
- Referenced schemas: `LocaleCapabilities`, `CreateLocaleRequest`, `Language`, `LocaleApps`, all under `#/components/schemas`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: supplies shared `$ref` targets via relative paths. These are the `Unauthorized`, `Forbidden`, `Conflict` and `ValidationError` responses and the `Location` header. The comments also mention a `{locale}` scalar that other modules `$ref`.
- **`src/modules/locales/authorization.yaml`**: not referenced in the visible portion. The permission strings used here (`create:Locale`, `display:Locale`) are presumably defined there.

## Notes
- **Tier 1** is the API's own copy: deployed files under `shared/locales/` and `src/modules/*/locales/`, loaded into i18next.
  - It is served by `GET /locales/{locale}/dictionary`.
  - Staff overrides still reach `t()` through `src/infrastructure/i18n/overrides.ts`, so only the dictionary route is files-only.
- **Tier 2** is the client's copy: MongoDB rows edited via admin routes and served by `GET /locales/{locale}/messages`.
  - Nothing in the request path reads it, so a database failure only affects that one endpoint.
- One language is chosen per request from the active ones. A language registered without a deployed file is still served, and API messages fall back to the default language one at a time.
- Apps are identified by configurable ids such as `demo-be` and `demo-fe`, never an enum. Stored rows are keyed by (language, app, key).
- `messages` means the built dictionary: public, read-only and nested. `entries` means the rows: admin, CRUD, flat and paginated.
- The path parameter is `{locale}`, while a stored language's own field is `tag`. They hold the same value.
- Indentation is 4 spaces.
