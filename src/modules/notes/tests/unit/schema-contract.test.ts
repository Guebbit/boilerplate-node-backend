/**
 * @module
 * The note schema's contract: what a stored note must carry, where it starts in its
 * lifecycle, and the one index its owner's list leans on.
 */
import { noteSchema } from '@modules/notes/model';
import { NoteStatus } from '@types';
import { defaultOf, enumOf, indexSpecs, optionsOf, requiredPaths } from '@tests/schema';

describe('noteSchema', () => {
    it('requires an owner, a title and a body, and nothing else', () => {
        expect(requiredPaths(noteSchema)).toEqual(['body', 'title', 'userId']);
    });

    it('restricts status to the contract enum and starts every note as a draft', () => {
        expect(enumOf(noteSchema, 'status')).toEqual(Object.values(NoteStatus));
        expect(defaultOf(noteSchema, 'status')).toBe(NoteStatus.draft);
    });

    it('leaves publishedAt absent until the first publish stamps it', () => {
        // A default here would mark every draft as already published.
        expect(defaultOf(noteSchema, 'publishedAt')).toBeUndefined();
    });

    it('indexes one owner’s notes, newest first', () => {
        expect(indexSpecs(noteSchema)).toContain('userId_1_createdAt_-1: userId+1, createdAt-1');
    });

    it('keeps timestamps, which the owner’s list is ordered by', () => {
        expect(optionsOf(noteSchema).timestamps).toBe(true);
    });
});
