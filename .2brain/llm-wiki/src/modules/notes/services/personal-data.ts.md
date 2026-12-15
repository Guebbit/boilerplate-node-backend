---
source: src/modules/notes/services/personal-data.ts
source_sha256: 181be18b781913b45a5774c5d028f4539e511fa2ecd7fd70135c32c91a613793
context_sha256: 124c67282fa7eda9a08e4fd3c97c67480efc6230666db677ec9ec54c0baedb49
generated_at: 2026-12-14T12:03:44.081253+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/personal-data.ts

## Purpose
Implements the notes module's personal-data hooks: exporting everything an account owns (`collectPersonalData`) and erasing it (`eraseForUser`). The module manifest declares these as `personalData`, so `account` and `users` can call them without importing the notes module.

## Key elements
- **`collectPersonalData(subject)`**: Reads every note owned by `subject.userId`, including drafts and archived notes. It pages through them with `readAll`, sorted by `createdAt` descending then `_id`, in pages of `MAX_CONFIGURED_PAGE_SIZE`. Each note is shaped with `presentNoteExport`, which also receives that note's titles in other languages.
- **`eraseForUser(userId, session)`**: Deletes all of the user's notes inside the erasure transaction with `noteRepository.deleteAllOf`. It then removes their translations with `removeTranslations('note', ids, session)`. It returns an `AfterErase` callback that deletes the cover images through `imageStore.remove`.
- **`titlesInOtherLanguages(ids)`** (internal): Builds a map of note id → language tag → `{ title }`. It covers the served locales except the fallback locale. It calls `resolveTranslations('note', ids, [tag])` once per tag, so there is no fallback between languages. Notes with no stored title get no entry.

## Relationships
- `../repository` (`noteRepository`): `findAll`, `normalize` and `deleteAllOf`. `deleteAllOf` returns the deleted `ids` and `imageUrls`.
- `../presenter`: `presentNoteExport` shapes each exported note.
- `@kernel/registry`: provides the `PersonalDataSubject` and `AfterErase` types for the contract.
- `@kernel/translation`: `resolveTranslations` and `removeTranslations` read and delete the translated titles.
- `@infrastructure/i18n`: `listServedLocales` and `getFallbackLocale` decide which languages are exported.
- `@infrastructure/persistence/search`: `readAll` and `MAX_CONFIGURED_PAGE_SIZE` drive the paging.
- `@infrastructure/persistence/create-repository`: `toObjectId` converts the user id for the query.
- `@infrastructure/adapters/image-store`: provides `imageStore`, which the after-erase step uses to delete cover image files.

## Notes
- Cover images are files and cannot be rolled back with the transaction. Their deletion is therefore returned as an after-erase step that runs only after a commit.
- The export only includes titles for served languages. The header comment says the port filters by served languages again, so a draft language cannot leave even if this process's locale list is stale.
- Titles are included "as a courtesy". The default-language title comes from the note itself.
