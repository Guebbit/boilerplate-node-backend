/**
 * @module
 * The one place a stored account becomes the `Account` or `User` contract — `account`'s own
 * controllers reach this through `accountUserService.toAccount`, never `./model` directly (the
 * persistence wall): a controller may not reach a module's model layer, so the shaping helper it
 * needs rides through the service. Pure: the lookups and the `actions` rules sit in `./services`.
 */

import type { Account, User, UserActions, UserListItem } from '@types';
import { carryVersion } from '@infrastructure/persistence/versioning';
import { decryptPii } from '@infrastructure/security/pii-encryption';
import { logger } from '@infrastructure/adapters/logger';
import { recordErrorOnActiveSpan } from '@infrastructure/observability/tracer';
import { phoneAad, type UserWire } from './model';
import { usersPhoneUnreadableTotal } from './metrics';

/**
 * The stored phone in plain text, `undefined` when there is none OR it cannot be decrypted.
 *
 * Quiet on purpose: one unreadable phone (a dropped key, a value copied to another row) must not
 * turn every account page into a 500. The failure is logged (the account id, never the value),
 * counted for `UserPhoneUnreadable` and put on the request's span instead. The data export is the
 * strict reader: it fails when this leaves a stored phone out (`./services/export-profile`).
 *
 * @param document - the account
 */
export const readablePhone = (document: Pick<UserWire, 'id' | 'phone'>): string | undefined => {
    if (document.phone === undefined) return undefined;
    // eslint-disable-next-line no-restricted-syntax -- decrypt throws for a dropped key or a copied value; the catch IS the quiet read, counted and logged
    try {
        return decryptPii(document.phone, phoneAad(document.id), 'user phone');
    } catch (error) {
        usersPhoneUnreadableTotal.inc();
        recordErrorOnActiveSpan(error);
        logger.warn({ message: 'A stored phone could not be read.', userId: document.id });
        return undefined;
    }
};

/** The `phone` key, present only when the stored phone is there and readable. */
const optionalPhone = (document: UserWire): { phone?: string } => {
    const phone = readablePhone(document);
    return phone === undefined ? {} : { phone };
};

/**
 * The fields `Account` and `User` share, ISO-stringifying the four {@link UserWire} redeclares as
 * `Date`. Takes {@link UserWire} rather than {@link UserDocument}: a hydrated document satisfies it
 * too (a superset), and `search()`'s already-normalized rows — which never carry
 * `password`/`tokens`/2FA credential material to begin with — need no document methods this only
 * ever reads plain fields off anyway.
 *
 * @param document - the account
 * @param role - the caller's CURRENT tenant role, read from the membership store by whoever calls
 *   this — never off the document, which holds no role of its own. `null` prints as absent, the
 *   same as every other optional field below.
 */
const sharedFields = (document: UserWire, role: string | null): Account => ({
    id: document.id,
    email: document.email,
    username: document.username,
    ...(role === null ? {} : { role }),
    ...(document.active === undefined ? {} : { active: document.active }),
    ...(document.verifiedAt ? { verifiedAt: document.verifiedAt.toISOString() } : {}),
    ...(document.pendingEmail === undefined ? {} : { pendingEmail: document.pendingEmail }),
    ...(document.imageUrl === undefined ? {} : { imageUrl: document.imageUrl }),
    ...(document.thumbnailUrl === undefined ? {} : { thumbnailUrl: document.thumbnailUrl }),
    ...(document.locale === undefined ? {} : { locale: document.locale }),
    /**
     * Stored encrypted (`./services/update`, under `NODE_PII_ENCRYPTION_KEY`) — this is the
     * one place a document's `phone` reaches the wire, hydrated or lean/searched alike, so it's
     * the one place that decrypts it. An unreadable one is left out ({@link readablePhone}).
     */
    ...optionalPhone(document),
    ...(document.website === undefined ? {} : { website: document.website }),
    ...(document.analyticsConsent === undefined
        ? {}
        : { analyticsConsent: document.analyticsConsent }),
    ...(document.analyticsConsentAt
        ? { analyticsConsentAt: document.analyticsConsentAt.toISOString() }
        : {}),
    ...(document.termsAcceptedAt
        ? { termsAcceptedAt: document.termsAcceptedAt.toISOString() }
        : {}),
    ...(document.termsVersion === undefined ? {} : { termsVersion: document.termsVersion }),
    ...(document.twoFactorEnabledAt
        ? { twoFactorEnabledAt: document.twoFactorEnabledAt.toISOString() }
        : {}),
    ...(document.createdAt ? { createdAt: document.createdAt.toISOString() } : {}),
    ...(document.updatedAt ? { updatedAt: document.updatedAt.toISOString() } : {}),
    ...(document.deletedAt ? { deletedAt: document.deletedAt.toISOString() } : {})
});

/**
 * An account as its own holder sees it (`/account`, the signup answer): no `actions`.
 *
 * @param role - the account's CURRENT tenant role, `null` for none
 */
export const presentAccount = (document: UserWire, role: string | null): Account =>
    carryVersion(document, sharedFields(document, role));

/**
 * An account as staff see it on the `/users` reads and writes: every shared field, the finished
 * `actions` block ({@link userActionsFor}, assembled by the caller). Only maps;
 * the rules behind `actions` live in `./services/actions`.
 *
 * @param document - the account
 * @param role - the account's CURRENT tenant role, `null` for none
 * @param actions - what the requesting caller may do to this account
 */
export const presentUser = (document: UserWire, role: string | null, actions: UserActions): User =>
    carryVersion(document, {
        ...sharedFields(document, role),
        actions,
        ...(document.purgeAt ? { purgeAt: document.purgeAt.toISOString() } : {})
    });

/**
 * An account as one row of the staff list: only what the table renders. No phone, website or
 * pending address, and the hold as a flag: the reason, end and note are the audited detail
 * read's. Nothing personal is decrypted here.
 *
 * @param document - the account
 * @param role - the account's CURRENT tenant role, `null` for none
 * @param actions - what the requesting caller may do to this account
 */
export const presentUserListItem = (
    document: UserWire,
    role: string | null,
    actions: UserActions
): UserListItem => ({
    id: document.id,
    email: document.email,
    username: document.username,
    ...(role === null ? {} : { role }),
    ...(document.active === undefined ? {} : { active: document.active }),
    ...(document.imageUrl === undefined ? {} : { imageUrl: document.imageUrl }),
    ...(document.thumbnailUrl === undefined ? {} : { thumbnailUrl: document.thumbnailUrl }),
    ...(document.purgeAt ? { purgeAt: document.purgeAt.toISOString() } : {}),
    ...(document.createdAt ? { createdAt: document.createdAt.toISOString() } : {}),
    ...(document.deletedAt ? { deletedAt: document.deletedAt.toISOString() } : {}),
    actions
});
