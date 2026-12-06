/**
 * @module
 * In any module: the only door to the collection. CRUD and search come from the shared factory;
 * what is added here is what this collection alone needs. Nothing outside the module imports it —
 * the service is the door. Here: translation, image and erasure writes beside the plain CRUD.
 *
 * @see docs/understand/layers.md#example-from-this-repo
 */

import { updateStatusIfIn as conditionalStatus } from '@infrastructure/persistence/conditional-status';
import type { ClientSession } from 'mongoose';
import { NoteStatus } from '@types';
import type { StoredNote } from './presenter';
import { noteModel, applyNoteTransform, type NoteDocument } from './model';
import {
    createRepository,
    toObjectId,
    type Repository
} from '@infrastructure/persistence/create-repository';
import type { ImageWriteback } from '@infrastructure/adapters/image.worker';
import { imageWritebackFor } from '@infrastructure/persistence/image-writeback';
import {
    translatableColumnsOf,
    type TranslatableColumns
} from '@infrastructure/persistence/translatable-columns';

/**
 * The repository, written out as a type: Mongoose's generics are too large for TypeScript to
 * serialize an inferred one at an export boundary (TS7056).
 */
export const noteRepository: Repository<NoteDocument, StoredNote> & {
    findScoped: (id: string, scope: Record<string, unknown>) => Promise<NoteDocument | null>;
    deleteAllOf: (
        userId: string,
        session: ClientSession
    ) => Promise<{ ids: string[]; imageUrls: string[] }>;
    translatable: TranslatableColumns;
    moveFrom: (
        id: string,
        before: NoteDocument['status'],
        fields: Pick<NoteDocument, 'status' | 'publishedAt'>,
        session?: ClientSession
    ) => Promise<NoteDocument | null>;
    writebackImage: ImageWriteback;
    countPublished: () => Promise<number>;
    publishedPage: (skip: number, limit: number) => Promise<{ id: string; updatedAt?: Date }[]>;
} = {
    ...createRepository<NoteDocument, StoredNote>(noteModel, {
        transform: applyNoteTransform,
        /**
         * What `search` accepts. `status` is left out on purpose: it is a closed enum, so the
         * service passes it as a scope rather than a free filter.
         */
        searchable: {
            objectIds: { id: '_id' },
            text: ['title', 'body'],
            sortable: { createdAt: 'createdAt', title: 'title', status: 'status' }
        }
    }),

    /**
     * One note by id, narrowed by an authorization scope in the same query — checking
     * visibility after the read is how a scoped find turns into an information leak. `async`
     * because `toObjectId` throws on a malformed id.
     *
     * @param id - the note's id
     * @param scope - the filter fragment the caller's keys compile to
     */
    findScoped: async (id, scope) => noteModel.findOne({ _id: toObjectId(id), ...scope }).exec(),

    /**
     * Delete everything one user owns, inside the caller's transaction.
     *
     * @param userId - the owner
     * @param session - the hard delete's transaction; every write here must take it
     * @returns `ids`: every deleted note, for the caller to take its translated titles with it;
     *   `imageUrls`: the cover images of the ones that had one, for the caller to remove once the
     *   transaction has committed
     */
    deleteAllOf: (userId, session) =>
        noteModel
            .find({ userId: toObjectId(userId) }, { imageUrl: 1 })
            .session(session)
            .lean()
            .exec()
            .then((rows) =>
                noteModel
                    .deleteMany({ userId: toObjectId(userId) }, { session })
                    .exec()
                    .then(() => ({
                        ids: rows.map((row) => String(row._id)),
                        imageUrls: rows.flatMap((row) => (row.imageUrl ? [row.imageUrl] : []))
                    }))
            ),

    /**
     * Move a note to another status, but only while it still holds the status the caller read.
     * Two requests moving one draft both read `draft`; only one write matches, so only one of them
     * announces.
     *
     * @param id - the note
     * @param before - the status the caller read; the write matches nothing if it has moved
     * @param fields - the move to write: the new status and the publish stamp
     * @param session - the move's transaction when it shares one with the outbox row (a publish)
     * @returns the saved note, or `null` when a peer changed the status first
     */
    moveFrom: (id, before, fields, session) =>
        conditionalStatus(noteModel, { _id: toObjectId(id) }, [before], fields.status, {
            set: fields,
            session
        }),

    /**
     * The image pipeline's writeback — see `ImageTarget.writeback`. Matches on the pending key, so
     * a stale or repeated job changes nothing.
     */
    translatable: translatableColumnsOf(noteModel),

    writebackImage: imageWritebackFor(noteModel),

    /** How many notes are published: what a sitemap sizes its files from. */
    countPublished: () => noteModel.countDocuments({ status: NoteStatus.published }).exec(),

    /**
     * One page of the published notes for a sitemap: id and last-change date only, in a stable order.
     *
     * @param skip - how many published notes come before the page
     * @param limit - the page size
     */
    publishedPage: (skip, limit) =>
        noteModel
            .find({ status: NoteStatus.published })
            .select({ updatedAt: 1 })
            .sort({ _id: 1 })
            .skip(skip)
            .limit(limit)
            .lean()
            .exec()
            .then((rows) => rows.map((row) => ({ id: String(row._id), updatedAt: row.updatedAt })))
};
