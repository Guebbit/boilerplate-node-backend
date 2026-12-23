/**
 * @module
 * Machine-to-machine credentials: mint, list, revoke, and the `CredentialResolver` that lets an
 * `sk_...` bearer token authenticate a request the way a JWT does.
 *
 * Owns:        the `apikeys` collection, outright — no other module reads or writes it.
 * Listens:    `account.sessions_revoked` (revokes what a person created on a possible
 *              compromise) and the owner's `users` events (role change, ban, deletion request,
 *              removal: the key managers are mailed to replace the key, which keeps working).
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
import { findOwnApiKeys, eraseOwnedKeys, revokeAllMintedBy } from './services/api-keys';
import { ownerLeft, ownerRoleChanged } from './services/owner-changes';
import { onDomainEvent } from '@kernel/events';
import { ACCOUNT_SESSIONS_REVOKED } from '@modules/account';
import {
    USER_DEACTIVATED,
    USER_DELETION_SCHEDULED,
    USER_REMOVED,
    USER_ROLE_CHANGED
} from '@modules/users';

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
    registerCredentialResolver('api_key', credentialResolver);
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
        onDomainEvent(ACCOUNT_SESSIONS_REVOKED, ({ userId, reason, endedAt }) =>
            // A password change ends sessions and leaves keys alone: a key does not hold the password.
            reason === 'password-change'
                ? undefined
                : revokeAllMintedBy(userId, reason, new Date(endedAt))
        );
        // The owner's own changes never touch a key: the managers are told, the key keeps its rules.
        onDomainEvent(USER_ROLE_CHANGED, ({ userId }) => ownerRoleChanged(userId));
        onDomainEvent(USER_DEACTIVATED, ({ userId }) => ownerLeft(userId, 'owner-banned'));
        onDomainEvent(USER_DELETION_SCHEDULED, ({ userId }) =>
            ownerLeft(userId, 'owner-deletion-requested')
        );
        onDomainEvent(USER_REMOVED, ({ userId }) => ownerLeft(userId, 'owner-removed'));
    },
    locales: path.join(__dirname, 'locales'),
    templates: path.join(__dirname, 'templates'),
    personalData: [
        {
            section: 'apiKeys',
            collect: (subject) => findOwnApiKeys(subject.userId),
            /**
             * A destroyed account's keys lose their owner and keep working, unless the account was
             * banned: those are revoked, inside the same transaction (`services/api-keys.ts`).
             */
            erase: (subject, session) => eraseOwnedKeys(subject, session)
        }
    ]
} satisfies AppModule;
