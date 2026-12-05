// requires-module: notes
/**
 * @module
 * `permitsOnRows` — the per-row answer to "may this caller update or delete THIS row?". The
 * conditions in `authorization.yaml` (`userId: $caller.id`) are the only encoding of "own rows";
 * this asks the same ability the query filter is compiled from, once per row.
 */

import { holdsSet, permitsOnRows } from '@kernel/ability';
import { callerAs } from '../../support/callers';

/** A row owned by `userId`, as the note module's rows carry it. */
const rowOf = (userId: string) => ({ userId, status: 'draft' });

describe('permitsOnRows', () => {
    it('lets an author act on their own row and not on another’s', () => {
        const permits = permitsOnRows(callerAs('editor', 'author-1'), 'Note', ['update', 'delete']);

        expect(permits(rowOf('author-1'))).toEqual({ update: true, delete: true });
        expect(permits(rowOf('author-2'))).toEqual({ update: false, delete: false });
    });

    it('lets an admin act on anyone’s row', () => {
        const permits = permitsOnRows(callerAs('admin', 'boss'), 'Note', ['update', 'delete']);

        expect(permits(rowOf('author-2'))).toEqual({ update: true, delete: true });
    });

    it('answers no for a caller with no rule for the subject', () => {
        const permits = permitsOnRows(callerAs('customer', 'shopper'), 'Note', [
            'update',
            'delete'
        ]);

        expect(permits(rowOf('shopper'))).toEqual({ update: false, delete: false });
    });

    it('does not let a row pick the tenant: the caller’s own is used', () => {
        const permits = permitsOnRows(callerAs('editor', 'author-1'), 'Note', ['update']);

        expect(permits({ ...rowOf('author-1'), tenantId: 'someone-else' })).toEqual({
            update: true
        });
    });
});

describe('holdsSet', () => {
    it('is false for a set nobody declared, even for an administrator', () => {
        expect(holdsSet(callerAs('admin', 'boss'), 'NoSuchSet')).toBe(false);
    });

    it('is true for an unrestricted caller, whatever the set', () => {
        expect(holdsSet(callerAs('admin', 'boss'), 'NoteManagement')).toBe(true);
    });

    it('needs every rule of the set: a moderator reads every note but may not remove any', () => {
        // `NoteDisplay` is `display:Note`; `NoteManagement` adds `admin:Note`, which a moderator lacks.
        const moderator = callerAs('moderator', 'mod-1');

        expect(holdsSet(moderator, 'NoteDisplay')).toBe(true);
        expect(holdsSet(moderator, 'NoteManagement')).toBe(false);
    });

    it('is false for a caller holding none of the set', () => {
        expect(holdsSet(callerAs('customer', 'shopper'), 'NoteDisplay')).toBe(false);
    });
});
