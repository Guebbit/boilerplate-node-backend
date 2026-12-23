/**
 * @module
 * The one place a stored token becomes the wire shape `openapi.yaml` declares. `create()` in
 * `./services/personal-tokens.ts` layers the plaintext `secret` on top of this same shape: a
 * secret is made, never stored, so it cannot come from the document itself.
 */

import type { PersonalToken } from '@types';
import type { PersonalTokenDocument } from './model';
import type { StoredPersonalToken } from './repository';

/**
 * Whether a token works right now, in the order the resolver refuses them: revoked and expired are
 * final, an owner who may not sign in suspends it (an unban or a restore brings it back).
 *
 * @param token - the stored row
 * @param ownerSuspended - the owner is banned, removed or waiting for deletion
 */
export const personalTokenStatus = (
    token: Pick<StoredPersonalToken, 'revokedAt' | 'expiresAt'>,
    ownerSuspended: boolean
): PersonalToken['status'] => {
    if (token.revokedAt) return 'revoked';
    if (new Date(token.expiresAt) <= new Date()) return 'expired';
    return ownerSuspended ? 'suspended' : 'active';
};

/**
 * A stored token mapped to the contract's wire shape. `model.ts`'s transform already applies
 * `_id` → `id` and drops `hash`; the cast narrows `toJSON()`'s return type, which is the schema's
 * own overload, not this module's wire type. `toJSON` leaves no date or id object (`serialize.ts`).
 */
export const presentPersonalToken = (document: PersonalTokenDocument): StoredPersonalToken =>
    document.toJSON() as StoredPersonalToken;
