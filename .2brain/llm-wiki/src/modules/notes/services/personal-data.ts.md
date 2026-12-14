---
source: src/modules/notes/services/personal-data.ts
source_sha256: 181be18b781913b45a5774c5d028f4539e511fa2ecd7fd70135c32c91a613793
context_sha256: 124c67282fa7eda9a08e4fd3c97c67480efc6230666db677ec9ec54c0baedb49
generated_at: 2026-12-14T08:17:06.620504+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/personal-data.ts

## Purpose
Declares what the notes module holds about a person, for the account's two personal-data operations: export (collect) and erasure (erase). These are exposed on the module manifest as `personalData`, so `account` and `users` can call them without importing the notes module. Here the data is the notes an account owns and their cover images.

## Key elements
- `collectPersonalData(subject)`: returns every note the subject owns (drafts and archived included), shaped via `presentNoteExport`. It reads all pages with `readAll`, using `noteRepository.findAll` filtered by `userId`, sorted by `createdAt` descending then `_id`, with page size `MAX_CONFIGURED_PAGE_SIZE`. Each note is paired with its titles in other served languages.
- `eraseForUser(userId, session)`: deletes all of the user's notes inside the erasure's transaction via `noteRepository.deleteAllOf`, then removes their translations with `removeTranslations('note', ids, session)`. Returns an `AfterErase` step that removes the cover images.
- `titlesInOtherLanguages(ids)` (internal): returns note id → language tag → `{ title }` for every served locale except the fallback locale. It calls `resolveTranslations('note', ids, [tag])` once per tag, sorted. Notes with no stored title get no entry.

## Relationships
- `src/modules/notes/repository.ts` (`noteRepository`): `findAll`, `normalize` and `deleteAllOf`.
- `src/modules/notes/presenter.ts`: `presentNoteExport` builds the export shape.
- `src/kernel/translation.ts`: `resolveTranslations` for export, `removeTranslations` for erasure.
- `src/kernel/registry.ts`: supplies the `AfterErase` and `PersonalDataSubject` types.
- `src/infrastructure/i18n/index.ts`: `listServedLocales` and `getFallbackLocale` decide which languages are exported.
- `src/infrastructure/persistence/search.ts`: `readAll` and `MAX_CONFIGURED_PAGE_SIZE` drive pagination.
- `src/infrastructure/persistence/create-repository.ts`: `toObjectId` converts the subject's user id.
- `src/infrastructure/adapters/image-store.ts`: the `imageStore` adapter used to delete cover image files after commit.
- `src/modules/notes/module.ts` wires these functions into the manifest. `src/modules/notes/tests/integration/capabilities.test.ts` is a related neighbor.

## Notes
- Cover images are files and cannot roll back with the transaction. They are deleted only in the returned `AfterErase` step, which runs after commit.
- Translations are requested one tag at a time so each answer is that language's own row, with no fallback. The port filters by served languages again, so a draft language is not exported even if the local locale list is stale.
- Rows that have other fields but no `title` are skipped.
- The export includes the other-language titles as a courtesy to whoever reads the file.
