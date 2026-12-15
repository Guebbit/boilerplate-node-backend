---
source: src/modules/locales/apps.ts
source_sha256: 87e769eb54f554dbb4e2c2f069f08f63a41a64fc6342ad137f583befc5a825f7
context_sha256: 934daf99e16f5227599ba2cfdd6ead6b2718e7612f150b2b4e1510ec3b0e6e12
generated_at: 2026-12-14T11:52:06.992877+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/apps.ts

## Purpose
Defines which "apps" (translation keyspaces) this deployment serves. An app is one consumer of the translation service, and entries are identified by (language, app, key), so two apps can share a key with unrelated strings. The set of app ids comes from configuration, not data. This stops an admin or an import typo from creating a keyspace nobody serves. Exactly one app is the `backend`, and all others are `frontend`.

## Key elements
- `backendApp()` returns the API's own app id from `NODE_LOCALE_APP_BACKEND` (default `demo-be`).
- `frontendApp()` returns the default frontend app id from `NODE_LOCALE_APP_FRONTEND` (default `demo-fe`). It is used when a client omits which app it wants.
- `extraFrontendApps()` (private) parses `NODE_LOCALE_APPS_EXTRA`, a comma-separated list of `id=Label` pairs. Each pair is split on `=` and trimmed, and the label falls back to the id if it is omitted.
- `listApps()` returns the full `LocaleAppDescriptor[]` in this order: backend (label `API`), default frontend (label `Frontend`), then the extras. Duplicate ids are removed, and the first occurrence wins.
- `frontendAppIds()` returns the ids of all apps with kind `frontend`.
- `isKnownApp(id)` checks whether an id is any configured app.
- `isFrontendApp(id)` checks whether an id is a frontend app, meaning its dictionary may be served.

## Relationships
- `./config` (`localesConfig`) supplies the three `NODE_LOCALE_APP*` settings. Everything here is derived from it on each call.
- `@types` (`src/types/index.ts`) provides `LocaleAppKind`, `LocaleApp` and `LocaleAppDescriptor`.
- According to the doc comments, `frontendAppIds` supplies the rows that `entryCount` counts and that the messages route may serve. `GET /locales/apps` publishes `listApps()`. `@infrastructure/i18n` layers the backend app's copy over deployed files.
- Other neighbors (`repository.ts`, `services/*`, `tests/unit/apps.*`, `scenarios/locales.ts`) sit alongside this module. This file's source does not show how they use it, other than the tests covering it.

## Notes
- Nothing is cached. Each helper re-reads config and rebuilds the list, so `isKnownApp` and `isFrontendApp` recompute `listApps()` on every call.
- The backend and default-frontend labels are hardcoded (`API`, `Frontend`). Only extra apps can carry custom labels.
- If an extra entry reuses the backend or default frontend id, it is silently dropped by the dedupe, and the first spelling wins.
- Extras are always `frontend`. No config path adds a second backend app.
