/**
 * @module
 * Mint, parse and verify a `pat_…` token: the generic half is `opaque-credential`'s own test, this
 * proves the module passes its own prefix and cannot be confused with a key.
 */

import {
    mintPersonalToken,
    parsePersonalToken,
    verifyPersonalToken,
    displayIdOf
} from '@modules/personal-tokens/credentials';
import { mintOpaqueCredential } from '@infrastructure/security/opaque-credential';

describe('a personal token', () => {
    it('is pat_ + an 8-character public prefix + _ + a secret, and verifies against its own hash', () => {
        const { plaintext, publicPrefix, hash } = mintPersonalToken();

        expect(plaintext.startsWith(`pat_${publicPrefix}_`)).toBe(true);
        expect(publicPrefix).toHaveLength(8);
        expect(verifyPersonalToken(plaintext, hash)).toBe(true);
        expect(verifyPersonalToken(`${plaintext}x`, hash)).toBe(false);
        expect(parsePersonalToken(plaintext)).toEqual({ publicPrefix });
        expect(displayIdOf(publicPrefix)).toBe(`pat_${publicPrefix}`);
    });

    it('does not parse an sk_ key, nor a pat_ value with no separator', () => {
        expect(parsePersonalToken(mintOpaqueCredential('sk_').plaintext)).toBeUndefined();
        expect(parsePersonalToken('pat_abcdefghXsecret')).toBeUndefined();
        expect(parsePersonalToken('pat_short')).toBeUndefined();
    });
});
