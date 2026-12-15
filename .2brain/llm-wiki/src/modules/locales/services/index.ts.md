---
source: src/modules/locales/services/index.ts
source_sha256: 698dc2e04270c45fdb8926bafc0b8a83829daeb92c269154ade7ba82cd87f302
context_sha256: 00fc7d8e95550d1302d51db74310f54159d52bc65e4418c8150a3c65b8038973
generated_at: 2026-12-14T11:54:19.939867+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/services/index.ts

## Purpose
Barrel for the locale service layer. It gathers the functions from the per-flow files in `services/` and exposes them as one object, `localeService`. That object is the only name that controllers, `module.ts` and tests import from the services folder. The header comments say nothing here is awaited by `t()` or the locale middleware. The overrides these functions write reach `t()` only through an overlay that is rebuilt off the request path.

## Key elements
- **`localeService`** is the single export. It is a plain object that lists every function the module exposes. The functions come from these groups:
  - **Capabilities and language description** (from `./capabilities`): `isRightToLeft`, `describeLanguage`, `staticCapability`, `dynamicCapability`, `mergeCapabilities`, `readDynamicTier`, `callerScope`, `readStanding`, `listCapabilities`, `readLanguage`, `describeStoredLanguage`.
  - **Actions** (from `./actions`): `standingOn`, `languageActions`.
  - **Apps** (from `../apps`): `listApps`.
  - **Key validation** (from `./keys`): `buildMessageTree`, `findUnsafeKeySegment`, `findKeyCollision`, `findBatchCollision`, `findDuplicateKey`.
  - **Messages** (from `./messages`): `readMessages`, `readApiOverrides`, `readLocaleOverlay`.
  - **Language lifecycle** (from `./languages`): `createLanguage`, `updateLanguage`, `activateLanguage`, `deactivateLanguage`, `removeLanguage`.
  - **Entries** (from `./entries`): `searchEntries`, `getEntry`, `createEntry`, `updateEntry`, `removeEntry`, `importEntries`.
  - **Translatables** (from `./translatables`): `setTranslatables`.
  - **Entity translations** (from `./translations`): `getEntityTranslations`, `updateEntityTranslations`, `replaceEntityTranslations`.
  - **Model pass-throughs** (from `../model`): `localeDisplayName`, `normalizeTag`.

## Relationships
- `../apps` (`src/modules/locales/apps.ts`) provides `listApps`, which this file re-exposes on the namespace.
- The controllers listed as neighbors are consumers. They include `get-locales`, `post-locale`, `update-locale`, `delete-locale`, `post-locale-activation`, `get-locale-apps`, `get-locale-messages`, `get-locale-entries`, `post-locale-entry`, `put-locale-entry`, `delete-locale-entry`, `update-locale-entries`, `get-entity-translations` and `update-entity-translations`. They reach the service layer through `localeService`.
- `../model` is imported here only for `localeDisplayName` and `normalizeTag`.

## Notes
- There are no loose re-exports. Adding a function to the module means adding it to this object and nothing else. A second list of names would have to be kept in step with the folder.
- Controllers may not import `../model` directly (the "persistence wall"). `localeDisplayName` and `normalizeTag` are on the service so that the two controllers validating a display name can reach them.
- The module follows a one-file-per-flow convention, documented in `docs/understand/layers.md`.
