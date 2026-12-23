/**
 * @module
 * The epoch rule: `sessionEnded` for a session (the resolver, the refresh path and the mint share
 * it) and `madeByEndedSession` for a personal token or a shop key.
 */

import { epochOf, madeByEndedSession, sessionEnded } from '../../domain/epoch';

describe('epochOf', () => {
    it('is 0 when no event ever moved the epoch', () => {
        expect(epochOf({})).toBe(0);
    });

    it('is the stored moment, in milliseconds', () => {
        expect(epochOf({ tokensValidAfter: new Date(1234) })).toBe(1234);
    });
});

describe('sessionEnded', () => {
    it('keeps a session whose mark is the account epoch, whatever the clock says', () => {
        expect(sessionEnded(0, {})).toBe(false);
        expect(sessionEnded(5000, { tokensValidAfter: new Date(5000) })).toBe(false);
    });

    it('ends a session whose mark is older than the account epoch', () => {
        expect(sessionEnded(4999, { tokensValidAfter: new Date(5000) })).toBe(true);
    });

    it('ends a session whose mark is NEWER than the account epoch, so a lowered epoch revives nothing', () => {
        expect(sessionEnded(5001, { tokensValidAfter: new Date(5000) })).toBe(true);
    });

    it('ends a session with no mark, even on an account whose epoch never moved', () => {
        expect(sessionEnded(undefined, {})).toBe(true);
    });
});

describe('madeByEndedSession', () => {
    const endedAt = new Date(5000);

    it('takes a credential made under an earlier epoch', () => {
        expect(madeByEndedSession(4999, endedAt)).toBe(true);
        expect(madeByEndedSession(0, endedAt)).toBe(true);
    });

    it('spares one made under the event or a later epoch, so a redelivery leaves a new login alone', () => {
        expect(madeByEndedSession(5000, endedAt)).toBe(false);
        expect(madeByEndedSession(5001, endedAt)).toBe(false);
    });

    it('takes a credential that carries no mark', () => {
        expect(madeByEndedSession(undefined, endedAt)).toBe(true);
    });
});
