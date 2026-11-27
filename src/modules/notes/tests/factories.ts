/**
 * @module
 * Note factories that touch the test database. The BUILDER lives one level up in
 * `../factories.ts`, the file the demo seed is built from; this file only persists what it returns.
 */

import { noteRepository } from '../repository';
import type { NoteDocument } from '../model';
import { makeNote, type NoteOverrides } from '../factories';

/**
 * Persist a note owned by `overrides.userId`.
 * @param overrides - the owner, plus whatever the case cares about
 */
export const createNote = (overrides: NoteOverrides): Promise<NoteDocument> =>
    noteRepository.create(makeNote(overrides));

/**
 * One stored field of a note, read back from the database — what a test asserts on after a
 * write, without reaching into a `findById(...)` result with an `await` in the middle.
 * @param id - the note's id
 * @param field - which field to read
 * @returns the stored value, or `undefined` when the note or the field is absent
 */
export const fieldOf = <TField extends keyof NoteDocument>(
    id: string,
    field: TField
): Promise<NoteDocument[TField] | undefined> =>
    noteRepository.findById(id).then((note) => note?.[field]);

/**
 * The stored note, to edit its own text the way its owner would and `saveNote` it back.
 * @returns the document, or `null` when there is none
 */
export const readNote = (id: string): Promise<NoteDocument | null> => noteRepository.findById(id);

/**
 * Persist a document a test already loaded and changed in memory.
 */
export const saveNote = (document: NoteDocument): Promise<NoteDocument> =>
    noteRepository.save(document);
