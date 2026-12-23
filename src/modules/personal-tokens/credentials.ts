/**
 * @module
 * Mint and verify a `pat_…` token: the `sk_…` machinery of `@infrastructure/security/opaque-credential`
 * with this module's prefix.
 *
 * @see docs/modules/personal-tokens.md#the-token
 */

import { PERSONAL_TOKEN_PREFIX } from '@kernel/authentication';
import {
    mintOpaqueCredential,
    parseOpaqueCredential,
    verifyOpaqueCredential
} from '@infrastructure/security/opaque-credential';

/** Mint `pat_<prefix>_<secret>`; the plaintext is shown once, the sha256 and the prefix are stored. */
export const mintPersonalToken = (): ReturnType<typeof mintOpaqueCredential> =>
    mintOpaqueCredential(PERSONAL_TOKEN_PREFIX);

/** Split a presented value into its public prefix, or `undefined` when it is not a `pat_` token of ours. */
export const parsePersonalToken = (token: string): { publicPrefix: string } | undefined =>
    parseOpaqueCredential(PERSONAL_TOKEN_PREFIX, token);

/** Does `plaintext` hash to `storedHash`? */
export const verifyPersonalToken = (plaintext: string, storedHash: string): boolean =>
    verifyOpaqueCredential(plaintext, storedHash);

/** The display-safe id of a token: what a list shows and the audit trail's `actorCredentialId` carries. */
export const displayIdOf = (publicPrefix: string): string =>
    `${PERSONAL_TOKEN_PREFIX}${publicPrefix}`;
