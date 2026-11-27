/**
 * @module
 * The note's lifecycle rules, with no database: which events each status allows, when
 * `publishedAt` stamps, and the body ceiling.
 */

import { NoteStatus } from '@types';
import {
    canApply,
    noteActionsFor,
    fitsBodyLength,
    initialNoteStatus,
    isPublished,
    shouldStampPublishedAt,
    statusAfter
} from '../../domain';

describe('initialNoteStatus', () => {
    it('is draft: nothing is public until its owner says so', () => {
        expect(initialNoteStatus).toBe(NoteStatus.draft);
    });
});

describe('canApply', () => {
    it.each([
        ['publish', NoteStatus.draft],
        ['archive', NoteStatus.draft],
        ['archive', NoteStatus.published],
        ['unarchive', NoteStatus.archived]
    ] as const)('allows %s from %s', (event, status) => {
        expect(canApply(event, status)).toBe(true);
    });

    it.each([
        ['publish', NoteStatus.published],
        ['publish', NoteStatus.archived],
        ['archive', NoteStatus.archived],
        ['unarchive', NoteStatus.draft],
        ['unarchive', NoteStatus.published]
    ] as const)(
        'refuses %s from %s: a published note is withdrawn by archiving it',
        (event, status) => {
            expect(canApply(event, status)).toBe(false);
        }
    );
});

describe('statusAfter', () => {
    it.each([
        ['publish', NoteStatus.published],
        ['archive', NoteStatus.archived],
        ['unarchive', NoteStatus.draft]
    ] as const)('leaves a note %s-ed in %s', (event, status) => {
        expect(statusAfter(event)).toBe(status);
    });
});

describe('isPublished', () => {
    it('is true for published only', () => {
        expect(Object.values(NoteStatus).filter((status) => isPublished(status))).toEqual([
            NoteStatus.published
        ]);
    });
});

describe('shouldStampPublishedAt', () => {
    it('stamps the first time a note is published', () => {
        expect(shouldStampPublishedAt(NoteStatus.published, undefined)).toBe(true);
    });

    it('never moves a stamp that is already there', () => {
        expect(shouldStampPublishedAt(NoteStatus.published, new Date())).toBe(false);
    });

    it.each([NoteStatus.draft, NoteStatus.archived])(
        'does not stamp for a write that leaves it %s',
        (status) => {
            expect(shouldStampPublishedAt(status, undefined)).toBe(false);
        }
    );
});

describe('fitsBodyLength', () => {
    it('accepts a body exactly at the ceiling', () => {
        expect(fitsBodyLength('abc', 3)).toBe(true);
    });

    it('refuses a body one character over it', () => {
        expect(fitsBodyLength('abcd', 3)).toBe(false);
    });
});

describe('noteActionsFor', () => {
    it.each([
        [NoteStatus.draft, { publish: true, archive: true, unarchive: false }],
        [NoteStatus.published, { publish: false, archive: true, unarchive: false }],
        [NoteStatus.archived, { publish: false, archive: false, unarchive: true }]
    ])('lists the open events for a caller who may edit a note in %s', (status, open) => {
        expect(noteActionsFor(status, { update: true, delete: true })).toEqual({
            ...open,
            update: true,
            delete: true
        });
    });

    it('lists no event for a caller who may not edit', () => {
        expect(noteActionsFor(NoteStatus.draft, { update: false, delete: false })).toEqual({
            publish: false,
            archive: false,
            unarchive: false,
            update: false,
            delete: false
        });
    });
});
