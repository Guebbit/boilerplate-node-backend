/**
 * A real `sk_...` credential for a test that drives the mounted chain.
 *
 * Through the real `mint`, not a fixture: the secret has to be one `resolveCredential` will
 * actually recognise, and the minter has to really hold the keys — `mint` refuses a superset.
 * The key acts as itself: the minter is only the account `ownerOfCredential` names.
 */

import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { resolveCredential, type ResolvedApiKey } from '@kernel/authentication';
import type { TenantCallerContext } from '@types';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { epochOf } from '@modules/account/domain/epoch';
import { mint } from '@modules/api-keys/services/api-keys';
import { apiKeyRepository } from '@modules/api-keys/repository';
import { parseApiKeyToken } from '@modules/api-keys/credentials';
import { personalTokenFor } from '@modules/personal-tokens/tests/factories';
import { armAuthenticator } from './authenticator';
import { DAY_MS } from '@domain-primitives/time';

/**
 * Mint a credential holding exactly `permissions` and return its plaintext secret.
 *
 * @param permissions - the keys the credential holds, e.g. `['readAll:Product']`; the minter
 *   is an admin, so any declared key is mintable
 * @returns the plaintext secret, for an `Authorization: Bearer` header
 */
export const credentialHolding = async (permissions: string[]): Promise<string> => {
    const user = await createUser({ verifiedAt: new Date() }, 'admin');
    // The minter's staff role counts only with an authenticator app armed, for a key as for a session.
    await armAuthenticator(user.id);
    // The minter is signed in now: the epoch the account holds after arming is the one its session carries.
    const sessionEpoch = epochOf((await userRepository.findById(user.id)) ?? {});
    const context: TenantCallerContext = {
        caller: {
            id: String(user._id),
            // `DEPLOYMENT_TENANT_ID`, not `TEST_TENANT_ID`: `createUser` writes the minter's membership under it.
            tenantId: DEPLOYMENT_TENANT_ID,
            scope: 'tenant',
            permissions,
            unrestricted: false,
            system: false
        },
        analyticsConsent: false,
        sessionEpoch
    };

    const result = await mint(
        {
            name: 'partner integration',
            permissions,
            expiresAt: new Date(Date.now() + 7 * DAY_MS).toISOString()
        },
        context
    );
    if (!result.success || !result.data) throw new Error('mint failed in test setup');

    return result.data.secret;
};

/**
 * A real `pat_...` token holding exactly `permissions`, made through the real `create` for a new
 * account of `role`, which acts as that account.
 *
 * @param permissions - the rules the token holds, e.g. `['read:Account']`
 * @param role - the owner's role; a staff role gets an authenticator app, so its rules count
 * @returns the owner and the plaintext secret, for an `Authorization: Bearer` header
 */
export const personalTokenHolding = async (
    permissions: string[],
    role = 'customer'
): Promise<{ userId: string; secret: string }> => {
    // Its own address: a test that also signs in as the default `user` must not collide with it.
    const user = await createUser(
        {
            verifiedAt: new Date(),
            email: `token-owner-${role}@example.com`,
            username: `token-owner-${role}`
        },
        role
    );
    if (role !== 'customer') await armAuthenticator(user.id);
    const made = await personalTokenFor(user.id, permissions);

    return { userId: user.id, secret: made.secret };
};

/**
 * What `resolveCredential` resolves for `secret`, or `undefined` when it was refused — the happy
 * path's value without the `{ ok }` wrapper, for a test that asserts on the caller.
 *
 * @param secret - the plaintext `sk_...` credential
 */
export const credentialOf = (secret: string): Promise<ResolvedApiKey | undefined> =>
    resolveCredential('api_key', secret).then((resolution) =>
        // `ok` of the `api_key` resolver is the `api_key` member: the kernel dispatches on the kind.
        'ok' in resolution && resolution.ok.kind === 'api_key' ? resolution.ok : undefined
    );

/**
 * The stored row of the key behind `secret`, read from the collection and not through the resolver,
 * so a test can compare what the resolver answered with what is stored.
 */
const rowOf = (secret: string) =>
    apiKeyRepository.findAnyByPrefix(parseApiKeyToken(secret)?.publicPrefix ?? '').then((row) => {
        if (!row) throw new Error('the key has no row');
        return row;
    });

/**
 * The account that created the key behind `secret`: its row's owner, never its caller id (a key
 * acts as itself).
 *
 * @param secret - the plaintext `sk_...` credential
 * @throws {Error} when the key has no row or no owner
 */
export const ownerOfCredential = (secret: string): Promise<string> =>
    rowOf(secret).then((row) => {
        if (!row.createdByUserId) throw new Error('the key has no owner');
        return row.createdByUserId;
    });

/**
 * The id of the key behind `secret`, from its stored row: what its caller id must equal.
 *
 * @param secret - the plaintext `sk_...` credential
 */
export const idOfCredential = (secret: string): Promise<string> =>
    rowOf(secret).then((row) => String(row._id));
