/**
 * @module
 * `account/session/key-ring.ts` — the pure `kid` math `jwt.ts` verifies against. No signing here;
 * that's `session-jwt.test.ts`'s job against the real library.
 */

import { keyId, keyForId } from '@modules/account/session/key-ring';

describe('keyId', () => {
    it('is stable for the same secret', () => {
        expect(keyId('a-secret')).toBe(keyId('a-secret'));
    });

    it('differs between distinct secrets', () => {
        /**
         * The property a ring depends on: two members must not collide, or a token signed with
         * one could verify against the other.
         */
        expect(keyId('a-secret')).not.toBe(keyId('another-secret'));
    });
});

describe('keyForId', () => {
    const ring = ['newest-secret', 'oldest-secret'];

    it('finds the ring member a kid names', () => {
        expect(keyForId(ring, keyId('oldest-secret'))).toBe('oldest-secret');
    });

    it('names the same member after the ring is reordered or its oldest entry dropped', () => {
        /**
         * The doc's own requirement: dropping the oldest ring entry must not silently repoint an
         * existing token's `kid` at a different key, which a positional scheme would do.
         */
        const kid = keyId('newest-secret');

        expect(keyForId(['newest-secret', 'oldest-secret'], kid)).toBe('newest-secret');
        expect(keyForId(['oldest-secret', 'newest-secret'], kid)).toBe('newest-secret');
        expect(keyForId(['newest-secret'], kid)).toBe('newest-secret');
    });

    it('returns undefined for a kid naming no current member', () => {
        /**
         * A key this deployment has already retired — the caller turns this into a rejection,
         * never a crash.
         */
        expect(keyForId(ring, keyId('retired-secret'))).toBeUndefined();
    });

    it('returns undefined for an absent kid, rather than defaulting to ring[0]', () => {
        /**
         * A token minted with no `kid` at all must not be treated as signed by the current key —
         * that would let an unkeyed forgery pass as though it named the newest secret.
         */
        expect(keyForId(ring, undefined)).toBeUndefined();
    });
});
