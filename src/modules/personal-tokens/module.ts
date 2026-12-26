/**
 * @module
 * Personal access tokens: a person makes a `pat_…` token for their own script, which acts as them
 * within the rules they gave it and never beyond what they hold at that moment.
 *
 * Outside the e-commerce standard (OWASP API2:2023, no shop offers it): kept for the proof of
 * concept and built to be lifted into a project that is not a shop.
 *
 * Owns:        the `personaltokens` collection, outright.
 * Listens:    `account.sessions_revoked`: every live token whose `sessionEpoch` is older than
 *              `endedAt` is revoked and the owner mailed, whatever the reason.
 * Reaches far: registers `kernel/authentication.ts`'s `CredentialResolver` for kind
 *              `personal_token` from its own `onRegistered` hook, the shape `api-keys` uses.
 *
 * @see docs/modules/personal-tokens.md#the-token
 */

import path from 'node:path';
import type { AppModule } from '@kernel/registry';
import { registerCredentialResolver } from '@kernel/authentication';
import { onDomainEvent } from '@kernel/events';
import { ACCOUNT_SESSIONS_REVOKED } from '@modules/account';
import { personalTokensConfig } from './config';
import { accountRouter, staffRouter } from './routes';
import { fromBearerToken } from './services/resolver';
import {
    eraseOwnedTokens,
    findOwnPersonalTokens,
    revokeAllMadeBy
} from './services/personal-tokens';

/**
 * The resolver as one object for the module's lifetime: registering it again is a no-op, a fresh
 * object each time would trip the kernel's two-sign-in-modules throw.
 */
const credentialResolver = { fromBearerToken };

/**
 * Installs the credential resolver once this module is known to be enabled: registering it at
 * import time would let anything that merely imports this file enable `pat_…` authentication.
 */
const onRegistered = (): void => {
    registerCredentialResolver('personal_token', credentialResolver);
};

/** This module's manifest entry. */
export default {
    name: 'personal-tokens',
    mounts: [
        { basePath: '/account', routes: accountRouter },
        { basePath: '/personal-tokens', routes: staffRouter }
    ],
    onRegistered,
    subscribe: () => {
        onDomainEvent(ACCOUNT_SESSIONS_REVOKED, ({ userId, reason, endedAt }) =>
            revokeAllMadeBy(userId, reason, new Date(endedAt))
        );
    },
    locales: path.join(__dirname, 'locales'),
    templates: path.join(__dirname, 'templates'),
    personalData: [
        {
            section: 'personalTokens',
            collect: (subject) => findOwnPersonalTokens(subject.userId),
            /** The person's tokens are deleted with them, inside the same transaction. */
            erase: (subject, session) => eraseOwnedTokens(subject.userId, session)
        }
    ],
    config: [personalTokensConfig.slice]
} satisfies AppModule;
