---
source: src/modules/locales/apps.ts
source_sha256: 87e769eb54f554dbb4e2c2f069f08f63a41a64fc6342ad137f583befc5a825f7
context_sha256: 5a7b6a6e455135a13db6e4c0189256f114700d7eed625aac2691644e6466c780
generated_at: 2026-12-29T06:28:53.981107+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/apps.ts

## Purpose
Defines which apps (translation keyspaces) this deployment holds words for. An app is one consumer of the translation service, and entries are identified by (language, app, key), so two apps can share a key with unrelated strings. The app set comes from configuration, not data, so an admin or import typo can't create a keyspace nobody serves. Exactly one app is the `backend`, which is the API's own copy layered over deployed files by `@infrastructure/i18n`. All others are `frontend`. `GET /locales/apps` publishes the list.

## Key elements
- `backendApp()` returns the backend app id from `NODE_LOCALE_APP_BACKEND` (default `demo-be`).
- `frontendApp()` returns the default frontend app id from `NODE_LOCALE_APP_FRONTEND` (default `demo-fe`). It is used when a client doesn't say which app it wants.
- `extraFrontendApps()` (module-private) parses `NODE_LOCALE_APPS_EXTRA`, a comma-separated list of `id=Label` pairs such as `mobile=Mobile app,kiosk=Store kiosk`. It trims each part, and the label falls back to the id when omitted. All extras are `frontend`.
- `listApps()` returns `LocaleAppDescriptor[]` in the order backend (label "API"), default frontend (label "Frontend"), then extras. It de-duplicates by id, and the first occurrence wins.
- `frontendAppIds()` returns the ids of the apps with kind `frontend`. These are the rows `entryCount` counts and the messages route may serve.
- `isKnownApp(id)` reports whether the id is any listed app.
- `isFrontendApp(id)` reports whether the id is a frontend app, meaning its dictionary may be served.

## Relationships
- Reads all of its settings through `localesConfig()` from `./config`.
- Uses `LocaleAppKind`, `LocaleApp` and `LocaleAppDescriptor` from `@types` (`src/types/index.ts`).
- The doc comments say the frontend id list feeds `entryCount` and the messages route, and that `GET /locales/apps` publishes `listApps()`. The consuming files are most likely the neighboring `repository.ts` and `services/*` (such as `messages.ts`, `languages.ts` and `capabilities.ts`). The comments don't tie these files to specific functions.
- `tests/unit/apps.test.ts` and `apps.fixture.ts` cover this module.

## Notes
- Every function re-reads config on each call. Nothing is cached at module level, so config changes between calls take effect.
- An id that appears twice, such as an extra that repeats the backend id, is silently dropped, and the first spelling's label and kind win.
- The labels for the backend and default frontend are hard-coded (`API`, `Frontend`). Only extras can carry custom labels.
- An extra entry with an empty id isn't filtered out. Only the label falls back.
