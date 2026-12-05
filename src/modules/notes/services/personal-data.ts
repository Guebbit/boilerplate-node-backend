/**
 * @module
 * In any module: what it holds about one person, for the two things the account does with it — an
 * export (`collect`) and an erasure (`erase`). Declared on the manifest as `personalData`; `account`
 * and `users` call these without importing this module.
 * Here: the notes an account owns, and their cover images.
 * Delete it if: the module holds nothing about a person.
 *
 * @see docs/understand/modules.md#the-manifest
 */

import type { ClientSession } from 'mongoose';
import type { ExportNote } from '@types';
import { imageStore } from '@infrastructure/adapters/image-store';
import { getFallbackLocale, listServedLocales } from '@infrastructure/i18n';
import { toObjectId } from '@infrastructure/persistence/create-repository';
import { MAX_CONFIGURED_PAGE_SIZE, readAll } from '@infrastructure/persistence/search';
import type { AfterErase, PersonalDataSubject } from '@kernel/registry';
import { removeTranslations, resolveTranslations } from '@kernel/translation';
import { presentNoteExport } from '../presenter';
import { noteRepository } from '../repository';

/**
 * The titles of these notes in the languages the site is served in, other than its default one:
 * note id → language tag → title. A note with no stored title has no entry, never an empty one.
 *
 * Asked one tag at a time, so each answer is that language's own row and nothing falls back. The
 * port filters by the served languages again, so a draft language cannot leave, even when this
 * process's list is a minute stale.
 *
 * @param ids - the notes of one page of the export
 * @see docs/modules/notes.md#personal-data
 */
const titlesInOtherLanguages = (
    ids: string[]
): Promise<Map<string, Record<string, { title: string }>>> => {
    const tags = listServedLocales()
        .filter((tag) => tag !== getFallbackLocale())
        .toSorted();
    return Promise.all(tags.map((tag) => resolveTranslations('note', ids, [tag]))).then(
        (answers) => {
            const titles = new Map<string, Record<string, { title: string }>>();
            for (const [index, answer] of answers.entries()) {
                for (const [id, fields] of answer) {
                    // A row can hold other fields and no title: the title is what this file carries.
                    if (Object.hasOwn(fields, 'title')) {
                        titles.set(id, {
                            ...titles.get(id),
                            [tags[index]]: { title: fields.title }
                        });
                    }
                }
            }
            return titles;
        }
    );
};

/**
 * Every note the subject owns, drafts and archived included, in the contract's shape, each with its
 * title in the other served languages as a courtesy to whoever reads the file.
 *
 * @param subject - who the export is about
 */
export const collectPersonalData = (subject: PersonalDataSubject): Promise<ExportNote[]> =>
    readAll(
        (page) =>
            noteRepository
                .findAll(
                    { userId: toObjectId(subject.userId) },
                    {
                        sort: { createdAt: -1, _id: 1 },
                        skip: (page - 1) * MAX_CONFIGURED_PAGE_SIZE,
                        limit: MAX_CONFIGURED_PAGE_SIZE
                    }
                )
                .then((rows) => {
                    const notes = noteRepository.normalize(rows);
                    return titlesInOtherLanguages(notes.map(({ id }) => id)).then((titles) =>
                        notes.map((note) => presentNoteExport(note, titles.get(note.id)))
                    );
                }),
        MAX_CONFIGURED_PAGE_SIZE
    );

/**
 * Delete everything the user owns, inside the erasure's transaction, and its translated titles
 * with it. The cover images are files, not rows, so they cannot roll back: they go in the
 * returned step, which runs only after a commit.
 *
 * @param userId - the account being erased
 * @param session - the erasure's transaction
 */
export const eraseForUser = (userId: string, session: ClientSession): Promise<AfterErase> =>
    noteRepository
        .deleteAllOf(userId, session)
        .then(({ ids, imageUrls }) =>
            removeTranslations('note', ids, session).then(() => imageUrls)
        )
        .then(
            (imageUrls) => () =>
                Promise.all(imageUrls.map((imageUrl) => imageStore.remove(imageUrl))).then(
                    () => undefined
                )
        );
