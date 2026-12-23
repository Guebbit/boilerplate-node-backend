/**
 * @module
 * Test setup for personal tokens: a real token through the real `create`, for a test that drives
 * the mounted chain. The secret has to be one `resolveCredential` recognises, so it is made, never
 * written by hand.
 */

import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import type { TenantCallerContext } from '@types';
import { DAY_MS } from '@domain-primitives/time';
import { create } from '../services/personal-tokens';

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
    const context: TenantCallerContext = {
        caller: {
            id: ownerId,
            tenantId: DEPLOYMENT_TENANT_ID,
            scope: 'tenant',
            permissions,
            unrestricted: false,
            system: false
        },
        analyticsConsent: false
    };

    return create(
        {
            name: 'my script',
            permissions,
            expiresAt: new Date(Date.now() + expiresInDays * DAY_MS).toISOString()
        },
        context,
        Math.floor(Date.now() / 1000)
    ).then((result) => {
        if (!result.success || !result.data) throw new Error('create failed in test setup');
        const { id, publicPrefix, secret } = result.data;
        return { id, publicPrefix, secret };
    });
};
