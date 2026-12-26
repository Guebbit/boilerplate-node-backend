/**
 * @module
 * Test setup for personal tokens: a real token through the real `create`, for a test that drives
 * the mounted chain. The secret has to be one `resolveCredential` recognises, so it is made, never
 * written by hand.
 */

import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import type { TenantCallerContext } from '@types';
import { DAY_MS } from '@domain-primitives/time';
import { userRepository } from '@modules/users/tests/factories';
import { create } from '../services/personal-tokens';
import { personalTokenModel } from '../model';

/** Install the module's resolver, as a real boot does once the module is enabled. */
export { default as personalTokensModule } from '../module';

/** A token as a test needs it: the secret to send, and the row it names. */
export interface MadeToken {
    id: string;
    publicPrefix: string;
    secret: string;
}

/**
 * Make a token holding `permissions` for `ownerId`, as the owner would: `create` checks the owner
 * holds them, so the caller carries exactly these rules. What the token may do at each call is
 * still capped at what the owner really holds then.
 *
 * @param ownerId - the person the token acts for
 * @param permissions - the rules to put on it
 * @param expiresInDays - how long it lives, a week by default
 * @throws {Error} when `create` refuses it
 */
export const personalTokenFor = (
    ownerId: string,
    permissions: string[],
    expiresInDays = 7
): Promise<MadeToken> => {
    // The session of an owner who is signed in now: the epoch the account holds today.
    return userRepository
        .findById(ownerId)
        .then((owner) => owner?.tokensValidAfter?.getTime() ?? 0)
        .then((sessionEpoch) => {
            const context: TenantCallerContext = {
                caller: {
                    id: ownerId,
                    tenantId: DEPLOYMENT_TENANT_ID,
                    scope: 'tenant',
                    permissions,
                    unrestricted: false,
                    system: false
                },
                analyticsConsent: false,
                sessionEpoch
            };

            return create(
                {
                    name: 'my script',
                    permissions,
                    expiresAt: new Date(Date.now() + expiresInDays * DAY_MS).toISOString()
                },
                context
            );
        })
        .then((result) => {
            if (!result.success || !result.data) throw new Error('create failed in test setup');
            const { id, publicPrefix, secret } = result.data;
            return { id, publicPrefix, secret };
        });
};

/** Put `count` live tokens on `ownerId` straight into the store: `create` would refuse past the limit. */
export const fillLiveTokens = (ownerId: string, count: number) =>
    personalTokenModel.insertMany(
        Array.from({ length: count }, (_unused, index) => ({
            tenant: DEPLOYMENT_TENANT_ID,
            userId: ownerId,
            name: `filler ${index}`,
            publicPrefix: `filler${String(index).padStart(2, '0')}`,
            hash: `hash-${index}`,
            permissions: ['read:Locale'],
            sessionEpoch: 0,
            expiresAt: new Date(Date.now() + DAY_MS)
        }))
    );
