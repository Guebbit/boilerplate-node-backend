/**
 * @module
 * The email-change transition table: every (state, event) pair, so an edge added or dropped by
 * mistake fails here, the state read from the fields and the clock, and the undo window a request
 * opens.
 */

import {
    authenticatorAddedSince,
    EMAIL_CHANGE_EVENTS,
    EMAIL_CHANGE_STATES,
    emailChangeNext,
    emailChangeStateOf,
    undoWindow
} from '../../domain';
import type { EmailChangeEvent, EmailChangeState } from '../../domain';

/** Every edge that applies; any pair not listed must not apply. */
const EDGES: readonly (readonly [EmailChangeState, EmailChangeEvent, EmailChangeState])[] = [
    ['idle', 'request', 'pending'],
    ['pending', 'request', 'pending'],
    ['pending', 'resend', 'pending'],
    ['pending', 'confirm', 'changed'],
    ['pending', 'cancel', 'idle'],
    ['pending', 'undo', 'idle'],
    ['changed', 'undo', 'idle'],
    ['changed', 'lapse', 'idle']
];

describe('emailChangeNext', () => {
    it.each(
        EMAIL_CHANGE_STATES.flatMap((state) =>
            EMAIL_CHANGE_EVENTS.map((event) => {
                const edge = EDGES.find(([from, on]) => from === state && on === event);
                return [state, event, edge?.[2]] as const;
            })
        )
    )('%s + %s leaves %s', (state, event, expected) => {
        expect(emailChangeNext(state, event)).toBe(expected);
    });
});

/** The moment every case below is judged at. */
const NOW = new Date('2026-05-01T12:00:00.000Z');

/** A window still open at {@link NOW}. */
const LIVE = new Date('2026-05-02T12:00:00.000Z');

/** A window already over. */
const PAST = new Date('2026-04-30T12:00:00.000Z');

/** A requested address. */
const PENDING = 'a@example.com';

/** An address left behind. */
const PREVIOUS = 'b@example.com';

describe('emailChangeStateOf', () => {
    it.each([
        ['nothing stored', {}, 'idle'],
        ['a waiting change with no date (unproved)', { pendingEmail: PENDING }, 'pending'],
        [
            'a waiting change inside its window',
            { pendingEmail: PENDING, emailUndoUntil: LIVE },
            'pending'
        ],
        [
            'a waiting change past its window',
            { pendingEmail: PENDING, emailUndoUntil: PAST },
            'idle'
        ],
        ['a confirmed change', { previousEmail: PREVIOUS, emailUndoUntil: LIVE }, 'changed'],
        [
            'a confirmed change past its window',
            { previousEmail: PREVIOUS, emailUndoUntil: PAST },
            'idle'
        ],
        ['a window ending exactly now', { previousEmail: PREVIOUS, emailUndoUntil: NOW }, 'idle'],
        ['an old address with no date', { previousEmail: PREVIOUS }, 'idle'],
        [
            'the same with a change waiting',
            { previousEmail: PREVIOUS, pendingEmail: PENDING },
            'pending'
        ],
        ['nulls', { pendingEmail: null, previousEmail: null, emailUndoUntil: null }, 'idle']
    ] as const)('reads %s as such', (_name, fields, expected) => {
        expect(emailChangeStateOf(fields, NOW)).toBe(expected);
    });
});

describe('undoWindow', () => {
    const TTL = 60_000;
    const FIRST = new Date('2026-04-29T00:00:00.000Z');

    it('opens a window from now, and dates the run from now', () => {
        expect(undoWindow({}, NOW, TTL)).toEqual({
            emailUndoUntil: new Date(NOW.getTime() + TTL),
            emailChangeRequestedAt: NOW
        });
    });

    it('keeps the first moment of a run whose link is still live', () => {
        const fields = { emailUndoUntil: LIVE, emailChangeRequestedAt: FIRST };

        expect(undoWindow(fields, NOW, TTL)).toEqual({
            emailUndoUntil: new Date(NOW.getTime() + TTL),
            emailChangeRequestedAt: FIRST
        });
    });

    it('starts again once the link has lapsed', () => {
        const fields = { emailUndoUntil: PAST, emailChangeRequestedAt: FIRST };

        expect(undoWindow(fields, NOW, TTL).emailChangeRequestedAt).toEqual(NOW);
    });
});

describe('authenticatorAddedSince', () => {
    const REQUESTED = new Date('2026-04-30T00:00:00.000Z');
    const BEFORE = new Date(REQUESTED.getTime() - 1);
    const AFTER = new Date(REQUESTED.getTime() + 1);

    it.each([
        ['armed after the request', REQUESTED, AFTER, true],
        ['armed in the same millisecond', REQUESTED, REQUESTED, true],
        ['armed before the request', REQUESTED, BEFORE, false],
        ['never armed', REQUESTED, undefined, false],
        ['no request on record', undefined, AFTER, false]
    ])('%s', (_name, requestedAt, enabledAt, expected) => {
        expect(authenticatorAddedSince(requestedAt, enabledAt)).toBe(expected);
    });
});
