---
source: src/modules/locales/routes.ts
source_sha256: b9554e318012c020d724848b94ae4669a3b85d111736f24b9a4465b71365d54f
context_sha256: 0e7db93327ca52eafa92dc6a78a1436b4046d2b1c1d32ef8a59ab974db67ddd3
generated_at: 2026-12-14T11:54:12.186582+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/routes.ts

## Purpose
Express router for locale discovery and translation administration, mounted at `/locales`. Public GET reads let unauthenticated clients fetch dictionaries. All writes are admin-gated and invalidate the shared Redis cache by tag.

## Key elements
- `router` — the exported Express `Router`.
- `MANIFEST_TAG` (`'locales:manifest'`) — cache tag for list-wide answers (the manifest and apps). Every language write clears it.
- `localeTag(locale)` — builds `locale:<canonical>` using `canonicalLocale`, so `PT-br` and `pt-BR` share a tag.
- `languageTags(request)` — returns the per-language tag read off `request.params.locale`.
- `clearLanguage` — `invalidateCache` middleware that clears that language's tag and the manifest tag.
- `clearCreatedLanguage` — the same for `POST /locales`. It reads the tag from the body via `bodyRecordOf`. If the body has no string tag, it clears only the manifest.
- `messagesCache` — `setCache(HOUR_SECONDS)` for `/:locale/messages`. It keys on the `?app=` parameter.
- `publicLocaleCache(tags)` — factory for the public read caches. They are language-neutral, `browserRevalidate`, and use a `scopeKey` based on `hasAnonymousReadScope`.
  - `manifestCache` uses it with `[MANIFEST_TAG]`.
  - `languageCache` uses it with `languageTags`.

### Routes
- **Public reads:**
  - `GET /` (`getLocales`), `/apps` (`getLocaleApps`), `/:locale/messages`, `/:locale/dictionary` (`getLocaleDictionary`), `/:locale` (`getLocale`).
  - `getAuth` is mounted on `/`, `/:locale/messages` and `/:locale`. It lets staff see inactive languages, and no token still works.
- **Language writes:**
  - `POST /`, `PUT` and `PATCH /:locale`, `POST /:locale/activate` and `/deactivate`, and `DELETE /:locale`.
  - These need `create`, `update` or `delete` on `Locale`, and they clear the cache.
- **Entries:**
  - Under `/:locale/entries` and `/:locale/apps/:app/entries[/:entryId]`.
  - The reads need `update:Locale` and are uncached. The writes clear the cache.
- **Entity translations:**
  - Under `/translations/:entityType/:id`: GET (`read:Translation`), PUT and PATCH (`update:Translation`). These are uncached.

## Relationships
- `@kernel/middlewares/authorizations` supplies `getAuth`, `isAuthOrCredential` and `requirePermission`, spelled out on each write route.
- `@infrastructure/http/middlewares/cache` supplies `setCache`, `invalidateCache` and the `CacheTags` type.
- `@infrastructure/http/request` supplies `bodyRecordOf`.
- `@kernel/access/query` supplies `hasAnonymousReadScope`, which the cache `scopeKey` functions use to tell staff callers apart from guests.
- `@domain-primitives/time` supplies `HOUR_SECONDS`, the cache TTL.
- `@infrastructure/i18n` supplies `canonicalLocale`.
- `./controllers/*` implement every handler. These include `get-locales`, `get-locale-messages`, `get-locale-apps`, `get-locale-entries`, `post-locale-activation`, `delete-locale`, `delete-locale-entry` and `get-entity-translations`. The others are `post-locale`, `update-locale`, `post-locale-entry`, `put-locale-entry`, `update-locale-entries` and `update-entity-translations`.

## Notes
- **Route order matters.** `/apps` and `/:locale/messages` are declared before `/:locale`, because Express matches the first route that fits.
- **Guards are spelled per route.** They are not applied with a shared `router.use`.
- **`browserRevalidate` is intentional.** Without it, an editor's save would clear Redis but not the browser's copy, and saving would look broken. The cost is one conditional request per read, answered `304` when nothing changed.
- **`scopeKey` bypasses Redis for staff.** For callers who are not guest-equivalent it skips the shared cache. This matters on the routes that use `getAuth`, since staff may see inactive languages.
- **Entry and translation reads are uncached on purpose.** They use `update:Locale` rather than `read:Locale`, because every visitor holds the read key and this is the editing screen.
- **Entity translations invalidate inside the service.** The cache tag comes from the translatables registry per `entityType`, which this module does not know, so the routes carry no `clearLanguage`.
- **Deleting the fallback language is refused.** A comment says the fallback language cannot be removed. The enforcement is not in this file.
