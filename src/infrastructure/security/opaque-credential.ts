/**
 * @module
 * The generic half of a long-lived opaque credential (`sk_…`, `pat_…`): mint, parse by position,
 * verify the digest, and the one-year ceiling on its life. A credential module passes its own
 * prefix and keeps its own row and names.
 *
 * Storage is sha256, not encryption: `randomBytes(32)` has no search space for a slow hash to make
 * expensive, the same reasoning as {@link hashToken}.
 *
 * @see docs/understand/security.md#machine-to-machine-credentials
 */

import { randomBytes } from 'node:crypto';
import { hashToken } from '@infrastructure/security/hash-token';
import { constantTimeEqual } from '@infrastructure/security/constant-time';

/**
 * Bytes of randomness in the public prefix. `base64url` of 6 bytes is ALWAYS exactly 8 characters
 * (48 bits ÷ 6 bits/char, no padding): a fixed length lets {@link parseOpaqueCredential} slice the
 * prefix out by position, where splitting on `_` would misalign, since base64url can contain one.
 */
const PREFIX_BYTES = 6;

/** The public prefix's fixed character length — see {@link PREFIX_BYTES}. */
const PUBLIC_PREFIX_LENGTH = 8;

/** Bytes of randomness in the secret half: 256 bits. */
const SECRET_BYTES = 32;

/** A freshly minted credential: the plaintext (shown to the caller once), and what gets stored. */
export interface MintedCredential {
    plaintext: string;
    publicPrefix: string;
    hash: string;
}

/**
 * Mint `<kindPrefix><public prefix>_<secret>`, both halves `base64url`. The public prefix is stored
 * and indexed: it turns verification into one lookup, and is not secret.
 *
 * @param kindPrefix - the credential kind's own prefix, e.g. `sk_`
 */
export const mintOpaqueCredential = (kindPrefix: string): MintedCredential => {
    const publicPrefix = randomBytes(PREFIX_BYTES).toString('base64url');
    const secret = randomBytes(SECRET_BYTES).toString('base64url');
    const plaintext = `${kindPrefix}${publicPrefix}_${secret}`;

    return { plaintext, publicPrefix, hash: hashToken(plaintext) };
};

/**
 * Split a presented value into its public prefix, or `undefined` when it is not one of ours (no
 * kind prefix, or no `_` where the public prefix ends): the first, cheap rejection, before any
 * lookup or hashing.
 *
 * @param kindPrefix - the credential kind's own prefix
 * @param token - the whole presented value
 */
export const parseOpaqueCredential = (
    kindPrefix: string,
    token: string
): { publicPrefix: string } | undefined => {
    if (!token.startsWith(kindPrefix)) return undefined;

    const prefixEnd = kindPrefix.length + PUBLIC_PREFIX_LENGTH;
    if (token.length <= prefixEnd || token[prefixEnd] !== '_') return undefined;

    return { publicPrefix: token.slice(kindPrefix.length, prefixEnd) };
};

/**
 * Does `plaintext` hash to `storedHash`? Compares the DIGESTS in constant time: hashing first
 * makes every comparison the same length, whatever length was presented.
 */
export const verifyOpaqueCredential = (plaintext: string, storedHash: string): boolean =>
    constantTimeEqual(hashToken(plaintext), storedHash);

/**
 * The latest moment a credential may expire at: one year from `now`. A calendar year, not a count
 * of days, so "one year" means what a person reading the contract thinks it means.
 *
 * @param now - the clock, injectable for tests
 */
export const latestExpiry = (now: Date = new Date()): Date => {
    const limit = new Date(now);
    limit.setFullYear(limit.getFullYear() + 1);
    return limit;
};
