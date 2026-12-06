/**
 * @module
 * Machine-to-machine credentials: mint, list, revoke, and the `CredentialResolver` that lets an
 * `sk_...` bearer token authenticate a request the way a JWT does.
 *
 * Owns:        the `apikeys` collection, outright — no other module reads or writes it.
 * Listens:    `account.sessions_revoked` and `account.authenticator_removed` — revokes what a person
 *              minted on a possible compromise, or when a staff member's last authenticator app goes.
 * Reaches far: registers `kernel/authentication.ts`'s `CredentialResolver` port from its own
 *              `onRegistered` hook, the same "module fills a kernel port" shape
 *              `account/module.ts`'s `registerAuthResolver` already establishes.
 *
 * @see docs/modules/api-keys.md#its-neighbourhood
 */

import path from 'node:path';
import type { AppModule } from '@kernel/registry';
import { registerCredentialResolver } from '@kernel/authentication';
import { router } from './routes';
import { fromBearerToken } from './services/resolver';
import { findOwnApiKeys, apiKeysDeleteByUserId, revokeAllMintedBy } from './services/api-keys';
import { onDomainEvent } from '@kernel/events';
import { ACCOUNT_AUTHENTICATOR_REMOVED, ACCOUNT_SESSIONS_REVOKED } from '@modules/account';

/**
 * The resolver as one object for the module's lifetime: registering it again is a no-op, a
 * fresh object each time would trip the kernel's two-sign-in-modules throw.
 */
const credentialResolver = { fromBearerToken };

/**
 * Installs the credential resolver once this module is known to be enabled — registering it
 * at import time would let anything that merely imports this file (a type, a test) enable
 * `sk_...` authentication for the whole app.
 */
const onRegistered = (): void => {
    registerCredentialResolver(credentialResolver);
};

/** This module's manifest entry. */
export default {
    name: 'api-keys',
    mounts: [{ basePath: '/api-keys', routes: router }],
    onRegistered,
    subscribe: () => {
        /**
         * A key outlives every session, so the events that end sessions wholesale revoke what the
         * person minted. `account/domain/revocation.ts` owns the list of causes. Owned here:
         * `account` knows nothing about keys, it only announces.
         */
        onDomainEvent(ACCOUNT_SESSIONS_REVOKED, ({ userId, reason }) =>
            revokeAllMintedBy(userId, reason)
        );
        // A staff member's authenticator app is gone, so the keys minted under it go too.
        onDomainEvent(ACCOUNT_AUTHENTICATOR_REMOVED, ({ userId }) =>
            revokeAllMintedBy(userId, 'authenticator-removed')
        );
    },
    locales: path.join(__dirname, 'locales'),
    templates: path.join(__dirname, 'templates'),
    personalData: [
        {
            section: 'apiKeys',
            collect: (subject) => findOwnApiKeys(subject.userId),
            /**
             * A destroyed account takes its minted credentials with it, inside the same
             * transaction — the same hook other modules each
             * declare on their own collection. Without this, an erased user's keys stayed live:
             * the credential resolver refuses them once the user is gone, but the rows themselves
             * outlived the account.
             */
            erase: ({ userId }, session) => apiKeysDeleteByUserId(userId, session)
        }
    ]
} satisfies AppModule;
