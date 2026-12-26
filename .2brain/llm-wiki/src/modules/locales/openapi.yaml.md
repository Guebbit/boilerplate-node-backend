---
source: src/modules/locales/openapi.yaml
source_sha256: 0f41de3ea4a75447089cd75a1dcb8751a012348e6e5e2c0c3222f1177d823919
context_sha256: 2a88736e3f167c159c4f844ecb84b950245555befd2e88bf24e18c9e7663c3bc
generated_at: 2026-12-25T00:21:38.896257+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/openapi.yaml

## Purpose
This is the OpenAPI 3.1.0 contract (v0.1.0) for the `locales` module. It documents the module's HTTP operations and the error codes they can return. It also holds the design rationale for how translations are stored and served. All operations are filed under the single `Locales` tag (family `Core`).

## Key elements
- **`x-error-codes`**: the module's error catalogue. Each code has an HTTP status and a description.
  - 404: `LOCALE_LANGUAGE_NOT_FOUND`, `LOCALE_ENTITY_TYPE_UNKNOWN`, `LOCALE_ENTITY_NOT_FOUND`.
  - 409: `LOCALE_LANGUAGE_EXISTS`, `LOCALE_LANGUAGE_IS_FALLBACK`, `LOCALE_LANGUAGE_ALREADY_ACTIVE`, `LOCALE_LANGUAGE_ALREADY_INACTIVE`, `LOCALE_ENTRY_KEY_EXISTS`, `LOCALE_ENTRY_KEY_COLLISION`.
  - 422: `LOCALE_ENTRY_KEY_INVALID`, `LOCALE_APP_UNKNOWN`.
- **`GET /locales`** (`listLocales`): public, unauthenticated, cacheable (`x-cache: revalidate`). Lists every offered language with its `apps` and `active` flag.
  - Callers with `readAll:Locale` also get switched-off registered languages and per-row `actions` flags. They are answered outside the shared cache (`private, no-cache`).
  - Security is `{}` or `bearerAuth`. It is unpaged.
  - Returns `LocaleCapabilities`.
- **`POST /locales`** (`createLocale`): registers a language in the dynamic tier. It requires `create:Locale` via bearer, API key or personal token. It takes `CreateLocaleRequest`, returns `Language` with 201 and a `Location` header, and can return 409 `LOCALE_LANGUAGE_EXISTS`.
- **`GET /locales/apps`** (`listLocaleApps`): public, cacheable, unpaged list of the configured apps. Each app has a `kind` of `backend` or `frontend`. Returns `LocaleApps`.
- **`GET /locales/{locale}/dictionary`**: serves the API's own deployed (tier 1) dictionary for one language. It is meant for clients that get no response at all and must render copy themselves.
- **`x-versioned: [post]`** on `/locales`: a bundler hint that adds `ETag` and `Content-Location` to the 2xx answers.
- **Schemas referenced** (defined elsewhere in the file's `components`): `LocaleCapabilities`, `CreateLocaleRequest`, `Language`, `LocaleApps`.

## Relationships
- `shared/contracts/openapi.root.yaml` supplies the shared pieces this file references through relative `$ref`s:
  - responses `Unauthorized`, `Forbidden`, `Conflict` and `ValidationError`
  - the `Location` header
- The security scheme names `bearerAuth`, `apiKeyAuth` and `personalTokenAuth` are used here by name.

## Notes
- **Two tiers that never merge.**
  - Tier 1 is the API's own copy: deployed files loaded into i18next, served by `/locales/{locale}/dictionary`. Staff overrides still reach `t()`, but the dictionary route is files-only.
  - Tier 2 is the client's copy: MongoDB rows edited through the admin routes and served by `/locales/{locale}/messages`. Nothing in the request path reads it, so a database failure costs at most that one endpoint.
- **Apps.** An app is a keyspace owned by one consumer (`demo-be`, `demo-fe`). Rows are identified by (language, app, key). App ids are configuration, not an enum in this file.
- **`messages` vs `entries`.** `messages` is the built, public, nested, read-only dictionary. `entries` are the admin CRUD rows, flat and paginated.
- **`{locale}` vs `tag`.** The path parameter is `{locale}` and the stored field is `tag`. They hold the same value.
- **Language selection.** One language is chosen per request from the languages that are switched on. A language registered without a deployed file is still served, but the API's own messages fall back to the default language one message at a time.
- The fallback language cannot be deactivated or deleted (`LOCALE_LANGUAGE_IS_FALLBACK`).
- Only the first few paths are visible here. The file is much larger, and the admin, entries and messages routes are not covered on this page.
