/**
 * @module
 * The generic half of an `sk_` / `pat_` credential: mint, parse by position, verify by digest, and
 * the one-year ceiling.
 */

import {
    latestExpiry,
    mintOpaqueCredential,
    parseOpaqueCredential,
    verifyOpaqueCredential
} from '@infrastructure/security/opaque-credential';

describe('mintOpaqueCredential', () => {
    it('mints <prefix><8 characters>_<secret>, never the same twice', () => {
        const first = mintOpaqueCredential('xx_');
        const second = mintOpaqueCredential('xx_');

        expect(first.publicPrefix).toHaveLength(8);
        expect(first.plaintext.startsWith(`xx_${first.publicPrefix}_`)).toBe(true);
        expect(first.hash).not.toBe(first.plaintext);
        expect(first.plaintext).not.toBe(second.plaintext);
        expect(first.publicPrefix).not.toBe(second.publicPrefix);
    });
});

describe('parseOpaqueCredential', () => {
    it('recovers the public prefix from a minted token', () => {
        const { plaintext, publicPrefix } = mintOpaqueCredential('xx_');

        expect(parseOpaqueCredential('xx_', plaintext)).toEqual({ publicPrefix });
    });

    it('is undefined for another kind’s prefix, a token too short, or one with no separator', () => {
        expect(parseOpaqueCredential('xx_', 'yy_abcdefgh_secret')).toBeUndefined();
        expect(parseOpaqueCredential('xx_', 'xx_tooshort')).toBeUndefined();
        expect(parseOpaqueCredential('xx_', 'xx_abcdefghXsecret')).toBeUndefined();
    });
});

describe('verifyOpaqueCredential', () => {
    it('compares against the SHA-256 of the token, not any other digest', () => {
        // The NIST FIPS 180-2 test vector for SHA-256("abc").
        expect(
            verifyOpaqueCredential(
                'abc',
                'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
            )
        ).toBe(true);
        expect(
            verifyOpaqueCredential(
                'abd',
                'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
            )
        ).toBe(false);
    });
});

describe('latestExpiry', () => {
    it('is one calendar year ahead, not 365 days', () => {
        expect(latestExpiry(new Date('2030-02-28T12:00:00.000Z')).toISOString()).toBe(
            '2031-02-28T12:00:00.000Z'
        );
        expect(latestExpiry(new Date('2031-03-01T12:00:00.000Z')).toISOString()).toBe(
            '2032-03-01T12:00:00.000Z'
        );
    });
});
