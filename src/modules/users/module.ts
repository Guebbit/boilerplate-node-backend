/**
 * @module
 * The user record: admin-facing search, read, write and soft delete. Reads roles through
 * `@modules/access`'s barrel, never writes there directly. Hard-deleting an account runs every
 * module's `personalData.erase` hook inside one transaction, keeping
 * those modules' arrows to `users` one-way. Authentication lives in
 * `account`, which reaches this module's barrel for the record it authenticates.
 *
 * Not in the import graph: `account` writes this same document — the shared kernel.
 *
 * @see docs/modules/users.md#its-neighbourhood
 */

import path from 'node:path';
import {
    resolvePersonalDataErasers,
    resolvePersonalDataMinimisers,
    type AppModule,
    type PublicEventTarget
} from '@kernel/registry';
import { onDomainEvent, type DomainEventMap } from '@kernel/events';
import { resolveAnalyticsProvider } from '@infrastructure/observability/analytics';
import { router } from './routes';
import { router as roleRouter } from './role-routes';
import { userRepository } from './repository';
import { findByIdWithCredentials } from './services/lookups';
import { exportSignInMethods } from './services/sign-in-methods';
import { reencryptUserPhones } from './services/reencrypt';
import { setPersonalDataErasers, setPersonalDataMinimisers } from './erasure-registry';
import { USER_ERASED, USER_PROFILE_CHANGED } from './events';
import { usersConfig } from './config';
import { usersAuditActions } from './audit';

/**
 * Resolves every module's `personalData.erase` and `minimise` hooks once every module is known, and
 * hands the list to `./services/remove.ts`'s hard-delete path through `./erasure-registry.ts` — the same
 * pattern `account/module.ts`'s `onRegistered` follows for `personalData` export sections.
 *
 * @param modules - every enabled module, for the erase-hook list
 */
const onRegistered = (modules: readonly AppModule[]): void => {
    setPersonalDataErasers(resolvePersonalDataErasers(modules));
    setPersonalDataMinimisers(resolvePersonalDataMinimisers(modules));
};

/**
 * This module's public (webhook-visible) events, ids only: `webhooks` subscribes to them through
 * `kernel/registry.ts`'s `resolvePublicEvents`. No value of the person's travels in a payload.
 */
const publicEvents: Readonly<Record<string, PublicEventTarget>> = {
    [USER_ERASED]: {
        toPublicEvent: (payload: DomainEventMap[typeof USER_ERASED]) => ({
            eventType: 'user.erased',
            data: { userId: payload.userId }
        })
    },
    [USER_PROFILE_CHANGED]: {
        toPublicEvent: (payload: DomainEventMap[typeof USER_PROFILE_CHANGED]) => ({
            eventType: 'user.updated',
            /** Names only: values would put a fresh copy of the person's data in the log. */
            data: { userId: payload.userId, changed: payload.changed }
        })
    }
};

/** This module's manifest entry: routes, locales, and the image writeback target. */
export default {
    name: 'users',
    mounts: [
        { basePath: '/users', routes: router },
        { basePath: '/users', routes: roleRouter }
    ],
    onRegistered,
    locales: path.join(__dirname, 'locales'),
    publicEvents,
    subscribe: () => {
        /**
         * The account is gone; the analytics provider may still hold its id. A rejection fails the
         * dispatch, so the outbox retries it and parks it `dead` (alerting) rather than losing it.
         */
        onDomainEvent(USER_ERASED, ({ userId }) => resolveAnalyticsProvider().forget(userId));
    },
    /**
     * `account`'s signup and profile-update flows write through this same `userRepository` —
     * there is no separate `users` collection for them to register their own target under.
     */
    imageTargets: { users: { writeback: userRepository.writebackImage } },
    staffReadPurposes: { [usersAuditActions.ADMIN_USER_VIEWED]: 'handling your account' },
    /**
     * Live accounts: not soft-deleted. Deactivated and unverified ones count; one whose owner
     * scheduled its deletion does not, since that stamps `deletedAt`. A bare total, no one's data.
     */
    figures: { total: () => userRepository.count({ deletedAt: null }) },
    personalData: [
        /**
         * `null` when the subject's own row is gone — `account`'s assembly answers 404 for
         * this section specifically, since nothing else in the export means anything without it.
         */
        {
            section: 'profile',
            collect: (subject) => findByIdWithCredentials(subject.userId)
        },
        // The ways in the account holds, as facts: providers linked and factors armed, no secrets.
        {
            section: 'signInMethods',
            collect: (subject) => exportSignInMethods(subject.userId)
        }
    ],
    /** The phone is PII-encrypted; the TOTP secrets on this document are `account`'s walk. */
    reencrypt: reencryptUserPhones,
    /** The PII encryption key: see `./config`. */
    config: [usersConfig.slice]
} satisfies AppModule;
