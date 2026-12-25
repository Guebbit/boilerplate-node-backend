/**
 * @module
 * Authentication and the account lifecycle: signup, login, refresh, password reset, logout
 * everywhere, and the two-step account deletion. A second service over `users`' record rather
 * than a merged one — `/account` and `/users` are different mounts.
 *
 * Owns:        `accountexports` (one row per account that asked for its data), `sessions`,
 *              `verificationtokens` and `erasureledgers` (who was erased, and when). The address book lives in `addresses`; the User record stays
 *              with `users`, kept replaceable for a future identity provider.
 * Shares:      the User document with `users` — the repo's one shared kernel, invisible to the
 *              import graph. Both read and write it, so a schema change there is agreed twice.
 *              Credentials stay on it on purpose.
 * Reaches far: `POST /account/export`, without an import graph to show for it — every module
 *              declares its own `personalData` section (`@kernel/registry.ts`), this module's own
 *              `onRegistered` hook resolves the list once every module is known and hands it in
 *              through `./services/personal-data-registry.ts`, and the export worker only
 *              assembles what it is given. See `services/export-job.ts`.
 * Queue:       `worker.account.export`, consumed here (`consumers`), declared in
 *              `./asyncapi.internal.yaml`.
 *
 * @see docs/modules/account.md#one-module
 * @see docs/modules/account-two-factor.md#what-the-user-document-carries
 */

import path from 'node:path';
import { type AppModule, resolvePersonalDataSections } from '@kernel/registry';
import { WORKER_CHANNELS, AccountExportJobPayloadSchema } from '@types';
import { registerAuthResolver } from '@kernel/authentication';
import { onDomainEvent } from '@kernel/events';
import { resolveAnalyticsProvider } from '@infrastructure/observability/analytics';
import { ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN } from './events';
import { USER_SETUP_REQUESTED, USER_DEACTIVATED, USER_DELETION_CANCELED } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import { accountAuthResolver } from './session/resolver';
import { accountConfig, breachedPasswordsConfig, exportStoreConfig } from './config';
import { sessionConfig } from './session/config';
import { oauthConfig } from './oauth/config';
import { requestAccountSetup } from './services/password-reset-request';
import { revokeFor } from './services/revocation';
import { handleRestoredByStaff } from './services/account-deletion';
import { router } from './routes';
import { accountService } from './services';
import { termsVersion } from './consent-record';
import { accountRateLimits } from './rate-limits';
import { setPersonalDataSections } from './services/personal-data-registry';
import { setAccountViews } from './session/account-view';
import { eraseExports } from './services/export';
import { recordErasure } from './services/erasure-ledger';
import { exportSessions, eraseSessionsAndTokens } from './services/sessions';
import { runExportJob } from './services/export-job';
import { reencryptTotpSecrets } from './services/reencrypt';
import { accountJobs } from './jobs';

/**
 * Everything this module installs once every enabled module is known: the auth resolver the whole
 * app's guards depend on, plus its own `personalData` export list — resolved here, by this module,
 * rather than by the app tier collecting it and handing it in by name.
 *
 * The resolver is registered HERE rather than at import time, so importing this file (a type, a
 * test) does not install it — only a module `registerModules` actually runs `onRegistered` for
 * does. The resolver itself rejects a bad token and resolves `undefined` for a token whose user is
 * gone: the guard answers both with 401, and only the trail tells them apart, a miss under its
 * reason and a gone user as `nobody` (a cookie stream: `not_authenticated`). The resolution logic
 * lives in `./session/resolver.ts`, alongside the session machinery; this file only installs it.
 *
 * @param modules - every enabled module, for `POST /account/export`'s section list and the
 *   members other modules add to the account answer
 */
const onRegistered = (modules: readonly AppModule[]): void => {
    registerAuthResolver(accountAuthResolver);
    setPersonalDataSections(resolvePersonalDataSections(modules));
    setAccountViews(modules.flatMap((module) => (module.accountView ? [module.accountView] : [])));
};

/** This module's manifest entry: routes, event subscriptions, and locales. */
export default {
    name: 'account',
    mounts: [{ basePath: '/account', routes: router }],
    jobs: accountJobs,
    /** The session config, OAuth providers and Terms version of `GET /config`. */
    publicConfig: () =>
        Promise.resolve({
            session: accountService.sessionConfig(),
            oauthProviders: accountService.oauthProviders(),
            termsVersion: termsVersion()
        }),
    /** The credential/signup/reset/MFA/password-check budgets — see `./rate-limits.ts`. */
    rateLimits: accountRateLimits,
    /**
     * The export build assembles every OTHER module's section; this module's own collection holds
     * the export itself, which is a COPY of what the sections already say. So it contributes no
     * data to an export (`collect` resolves `undefined`, which omits the section) and only
     * declares how an account's export row and file are erased with the account.
     */
    personalData: [
        {
            section: 'accountExports',
            collect: () => Promise.resolve(undefined),
            erase: ({ userId }, session) => eraseExports(userId, session)
        },
        /**
         * Metadata only. Erasing takes the one-time tokens with it: they have no section of
         * their own, being links in flight rather than something an export describes.
         */
        {
            section: 'sessions',
            collect: ({ userId }) => exportSessions(userId),
            erase: ({ userId }, session) => eraseSessionsAndTokens(userId, session)
        },
        /**
         * The erasure ledger: one row per erased account, written INSIDE the erasure transaction
         * so it exists exactly when the account is gone. Holds no personal data (id and date), so
         * there is nothing to export: `collect` resolves `undefined`, which omits the section.
         */
        {
            section: 'erasureLedger',
            collect: () => Promise.resolve(undefined),
            erase: (subject, session) => recordErasure(subject, session)
        }
    ],
    /**
     * `prefetch: 1` — a build reads every section of one account, the heaviest job this module
     * runs; one at a time per worker keeps a burst of requests from starving the others.
     */
    consumers: [
        {
            queue: WORKER_CHANNELS.ACCOUNT_EXPORT,
            kind: 'heavy',
            handler: runExportJob,
            schema: AccountExportJobPayloadSchema,
            prefetch: 1
        }
    ],
    // Token rings, the token windows and the second-factor key: see `./session/config.ts`.
    config: [
        accountConfig.slice,
        exportStoreConfig.slice,
        breachedPasswordsConfig.slice,
        sessionConfig.slice,
        oauthConfig.slice
    ],
    // The TOTP secrets, stored on the `users` document but encrypted under this module's key.
    reencrypt: reencryptTotpSecrets,
    onRegistered,
    subscribe: () => {
        /**
         * `users` creates a passwordless account and asks for a way in; this module owns the
         * tokens and mail that provide one. A deleted user before the event fires resolves to
         * `undefined` and the request is simply dropped — nobody is left to email.
         */
        onDomainEvent(USER_SETUP_REQUESTED, ({ userId }) =>
            accountUserService.getById(userId).then((user) => user && requestAccountSetup(user))
        );
        /**
         * A ban ends the sessions in the same transaction as the `users` write; the one-time links
         * (a reset, an email change) outlive it and must not stay spendable: "a ban ends every credential".
         */
        onDomainEvent(USER_DEACTIVATED, ({ userId }) => revokeFor('deactivation', userId));
        /**
         * Staff canceled an owner's scheduled deletion in `users`; the restore link this module
         * mailed is spent by that, and the owner is told it happened.
         */
        onDomainEvent(USER_DELETION_CANCELED, ({ userId, canceledAt }) =>
            handleRestoredByStaff(userId, new Date(canceledAt))
        );
        /**
         * Consent withdrawn, or refused the first time: the analytics provider may hold what was captured under it. A
         * rejection fails the dispatch, so the outbox retries it and parks it `dead` (alerting).
         */
        onDomainEvent(ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN, ({ userId }) =>
            resolveAnalyticsProvider().forget(userId)
        );
    },
    locales: path.join(__dirname, 'locales'),
    templates: path.join(__dirname, 'templates')
} satisfies AppModule;
