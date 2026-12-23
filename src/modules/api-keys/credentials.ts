/**
 * @module
 * Mint and verify — the one-way hashing half of a credential's lifecycle. Storage is sha256, not
 * encryption: a credential is verified, never re-signed with, so the right precedent is
 * `hashToken` (`@infrastructure/security/hash-token`), which `account/services/tokens.ts` already
 * uses for the same "high-entropy, one-time, no stretching needed" reasoning — `randomBytes(32)`
 * has no search space for bcrypt/argon2 to make expensive, so the ~100ms they would cost on every authenticated
 * request buys nothing.
 *
 * @see docs/understand/security.md#machine-to-machine-credentials
 */

import { API_KEY_TOKEN_PREFIX } from '@kernel/authentication';
import {
    mintOpaqueCredential,
    parseOpaqueCredential,
    verifyOpaqueCredential,
    type MintedCredential
} from '@infrastructure/security/opaque-credential';

/** A freshly minted credential: the plaintext (shown to the caller exactly once), and what gets stored. */
export type MintedApiKey = MintedCredential;

/**
 * Mint a new credential: `sk_<prefix>_<secret>`. The prefix is stored and indexed — it is what
 * turns verification into one indexed lookup instead of a collection scan, and it is NOT secret,
 * so a display column showing it (`sk_a1b2c3d4…`) leaks nothing.
 */
export const mintApiKey = (): MintedApiKey => mintOpaqueCredential(API_KEY_TOKEN_PREFIX);

/** Split a presented `Authorization` value into its public prefix, or `undefined` when it is not an `sk_` key of ours. */
export const parseApiKeyToken = (token: string): { publicPrefix: string } | undefined =>
    parseOpaqueCredential(API_KEY_TOKEN_PREFIX, token);

/** Does `plaintext` hash to `storedHash`? */
export const verifyApiKey = (plaintext: string, storedHash: string): boolean =>
    verifyOpaqueCredential(plaintext, storedHash);

/**
 * The display-safe identifier for a credential — the audit trail's `actorCredentialId` and
 * anywhere else a key needs naming without risking the secret. Never the database `_id`: an
 * operator recognises a key by its prefix, the same string a request presents and a list shows.
 */
export const displayIdOf = (publicPrefix: string): string =>
    `${API_KEY_TOKEN_PREFIX}${publicPrefix}`;
