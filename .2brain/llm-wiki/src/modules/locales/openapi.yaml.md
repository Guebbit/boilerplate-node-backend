---
source: src/modules/locales/openapi.yaml
source_sha256: ad7a0f07a43e6811fe523c263d17e6eb961a1b1b7f5e3f10fad3ce975edade92
context_sha256: 39a2cb308a8e6fc704c36e92e85086db6898438c42c7f73aa7861afd0ee0217c
generated_at: 2026-12-29T06:30:08.097894+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (`locales — module contract`, version `0.1.0`) for the locales module. It documents the module's HTTP surface and error codes, and its header comments explain the translation design: which tiers exist, what apps are, and how `messages` differ from `entries`.

## Key elements
- **`x-error-codes`**: the module's error catalogue, each with an HTTP status and a description.
  - 404: `LOCALE_LANGUAGE_NOT_FOUND`, `LOCALE_ENTITY_TYPE_UNKNOWN`, `LOCALE_ENTITY_NOT_FOUND`.
  - 409: `LOCALE_LANGUAGE_EXISTS`, `LOCALE_LANGUAGE_IS_FALLBACK`, `LOCALE_LANGUAGE_ALREADY_ACTIVE`, `LOCALE_LANGUAGE_ALREADY_INACTIVE`, `LOCALE_ENTRY_KEY_EXISTS`, `LOCALE_ENTRY_KEY_COLLISION`.
  - 422: `LOCALE_ENTRY_KEY_INVALID`, `LOCALE_APP_UNKNOWN`.
- **`tags`**: one tag, `Locales` (`x-family: Core`). Its description covers the following.
  - How `Content-Language` is set on the dictionary reads.
  - The staff exception: a caller with `readAll:Locale` whose first `Accept-Language` choice is a switched-off language gets draft text, with `Cache-Control: private, no-store`.
  - Note translations are written through `/locales/translations/note/{id}`.
- **Design comments**, which set out these concepts.
  - *Tier 1* is the API's own copy: deployed files under `shared/locales/` and `src/modules/*/locales/`, loaded into i18next, and served by `GET /locales/{locale}/dictionary`.
  - *Tier 2* is the client's copy: MongoDB rows edited through admin routes and served by `GET /locales/{locale}/messages`.
  - One language is picked per request from the languages that are switched on.
  - *Apps* are keyspaces (`demo-be`, `demo-fe`). A stored row is identified by (language, app, key).
  - `messages` is the built dictionary: public, read-only and nested. `entries` are the rows: admin, flat and paginated.
  - The `{locale}` path parameter and the body field `tag` are the same value.
- **Paths visible in this excerpt**:
  - `GET /locales` (`listLocales`): public or bearer, `x-cache: revalidate`, returns `LocaleCapabilities`. Each row has `apps`, `active` and per-language `actions`. Admins also see switched-off registered languages.
  - `POST /locales` (`createLocale`): requires `create:Locale` via bearer, API key or personal token. Takes `CreateLocaleRequest` and returns a `Language` with 201 and a `Location` header. It can fail with 409 `LOCALE_LANGUAGE_EXISTS`.
  - `GET /locales/apps` (`listLocaleApps`): public and unpaged. Lists configured apps, each with a `kind` of `backend` or `frontend`.
- **Extensions used**: `x-versioned: [post]` on `/locales`, `x-cache`, and per-operation `x-error-codes` mapping an HTTP status to code names.

## Relationships
- `shared/contracts/spectral.yaml`: the shared Spectral lint ruleset for contracts. The custom `x-*` extensions here (`x-error-codes`, `x-cache`, `x-versioned`, `x-family`) are presumably what it checks. That is inferred, since the ruleset isn't shown.
- `src/modules/locales/module.ts`: the module implementation this contract describes.
- `../../../shared/contracts/openapi.root.yaml`: supplies the shared `$ref` targets, namely the `Unauthorized`, `Forbidden`, `Conflict` and `ValidationError` responses and the `Location` header.

## Notes
- The error codes are declared once at the top. Each operation lists only the codes it can return, under its own `x-error-codes`, keyed by status.
- App ids are configuration and are never an enum in this file.
- `/locales` and `/locales/apps` are cacheable, and the public answer is the shared one. Only a `readAll:Locale` caller gets non-public answers, outside the shared cache.
- The fallback language cannot be deactivated or deleted, because every translatable entity's own text is written in it (`LOCALE_LANGUAGE_IS_FALLBACK`).
- A language registered in the database without a deployed file is still served, but the API's own messages in it fall back to the default language one at a time.
