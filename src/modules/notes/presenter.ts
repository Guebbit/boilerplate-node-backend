/**
 * @module
 * In any module: the one place a stored row becomes the wire shape `openapi.yaml` declares, so
 * every read and write answers with the same thing.
 * Here: the one field a document cannot supply is `actions`, decided by the caller's service and
 * handed in, never asked for here.
 *
 * @see docs/understand/layers.md#example-from-this-repo
 */

import type { Note, NoteActions } from '@types';
import { carryVersion } from '@infrastructure/persistence/versioning';
import type { NoteDocument } from './model';

/** A note as stored and read back: the contract's `Note` before the caller's `actions`. */
export type StoredNote = Omit<Note, 'actions'>;

/**
 * A document as the contract's `Note`.
 *
 * `.toJSON()` applies the model's transform (`_id` to `id`, owner as hex); Mongoose types its
 * result `any`, and the single cast below is what makes it a {@link Note}.
 *
 * @param document - the stored note
 * @param actions - what the caller may do to it
 */
export const presentNote = (document: NoteDocument, actions: NoteActions): Note =>
    carryVersion(document, {
        /**
         * The schema's `toJSON` transform produces the row shape `Note` names; Mongoose types
         * it as a generic object.
         * `toJSON` leaves no date or id object (`serialize.ts`); the contract tests check the rest.
         */
        ...(document.toJSON() as Note),
        actions
    });

/**
 * A search row (already in wire shape) as the contract's `Note`.
 *
 * @param row - one row of a repository search
 * @param actions - what the caller may do to this row
 */
export const presentNoteRow = (row: StoredNote, actions: NoteActions): Note =>
    carryVersion(row, {
        ...row,
        actions
    });

/**
 * A note as a data export carries it: the stored row without its per-caller `actions`, plus the
 * titles in the other served languages when it has any.
 */
export type ExportNote = Omit<Note, 'actions'> & {
    translations?: Record<string, { title: string }>;
};

/**
 * A row as the account data export carries it: no `actions`, which is per caller.
 * `translations` is there only for a note with at least one translated title, never as `{}`.
 *
 * @param row - one row of a repository read
 * @param translations - its titles in the other served languages, by tag; absent when it has none
 */
export const presentNoteExport = (
    row: StoredNote,
    translations?: Record<string, { title: string }>
): StoredNote & { translations?: Record<string, { title: string }> } => ({
    ...row,
    ...(translations && { translations })
});
