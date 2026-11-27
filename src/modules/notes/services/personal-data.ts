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
import { toObjectId } from '@infrastructure/persistence/create-repository';
import { MAX_CONFIGURED_PAGE_SIZE, readAll } from '@infrastructure/persistence/search';
import type { AfterErase, PersonalDataSubject } from '@kernel/registry';
import { presentNoteExport } from '../presenter';
import { ownerNameOf } from './owner';
import { noteRepository } from '../repository';

/**
 * Every note the subject owns, drafts and archived included, in the contract's shape.
 *
 * @param subject - who the export is about
 */
export const collectPersonalData = (subject: PersonalDataSubject): Promise<ExportNote[]> =>
    Promise.all([
        readAll(
            (page) =>
                noteRepository.findAll(
                    { userId: toObjectId(subject.userId) },
                    {
                        sort: { createdAt: -1, _id: 1 },
                        skip: (page - 1) * MAX_CONFIGURED_PAGE_SIZE,
                        limit: MAX_CONFIGURED_PAGE_SIZE
                    }
                ),
            MAX_CONFIGURED_PAGE_SIZE
        ),
        ownerNameOf(subject.userId)
    ]).then(([rows, ownerName]) =>
        noteRepository.normalize(rows).map((row) => presentNoteExport(row, ownerName))
    );

/**
 * Delete everything the user owns, inside the erasure's transaction. The cover images are files,
 * not rows, so they cannot roll back: they go in the returned step, which runs only after a commit.
 *
 * @param userId - the account being erased
 * @param session - the erasure's transaction
 */
export const eraseForUser = (userId: string, session: ClientSession): Promise<AfterErase> =>
    noteRepository
        .deleteAllOf(userId, session)
        .then(
            (imageUrls) => () =>
                Promise.all(imageUrls.map((imageUrl) => imageStore.remove(imageUrl))).then(
                    () => undefined
                )
        );
