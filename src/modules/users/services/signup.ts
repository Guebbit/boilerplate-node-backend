/**
 * @module
 * Account creation for `account`'s flows: self-service, OAuth, the decoy, and the undo.
 */

import type { ClientSession } from 'mongoose';
import type { UserDocument } from '../model';
import { userRepository } from '../repository';

/** The fields signup's anti-automation decoy path may set — never `verifiedAt`, which is never persisted anyway. */
export type SignupDecoyFields = Pick<
    UserDocument,
    | 'email'
    | 'username'
    | 'imageUrl'
    | 'thumbnailUrl'
    | 'analyticsConsent'
    | 'analyticsConsentAt'
    | 'termsAcceptedAt'
    | 'termsVersion'
    | 'locale'
>;

/**
 * Construct a document WITHOUT persisting it — signup's anti-automation deception path answers
 * with a document that looks real and was never written, so the body gives a policy-refused attempt
 * nothing to tell it from a genuine one. Mongoose stamps the two dates only on a save, so they are
 * set here, equal as on a new row.
 */
export const buildSignupDecoy = (data: SignupDecoyFields) => {
    const now = new Date();
    return userRepository.build({ ...data, createdAt: now, updatedAt: now });
};

/**
 * The fields a self-service signup may set — deliberately excludes `verifiedAt`/`active`/
 * `oauthAccounts`, which {@link registerFromOAuth} alone may set: passing any of them here would
 * let a self-service signup skip email verification the same way a provider-vouched one does.
 */
export type SelfServiceSignupFields = Pick<
    UserDocument,
    | 'username'
    | 'email'
    | 'imageUrl'
    | 'thumbnailUrl'
    | 'pendingImageKey'
    | 'password'
    | 'analyticsConsent'
    | 'analyticsConsentAt'
    | 'termsAcceptedAt'
    | 'termsVersion'
    | 'locale'
    | 'unverifiedDueAt'
    | 'unverifiedRemindersDue'
>;

/**
 * A self-service signup, from the request's own fields — `account`'s OWN orchestration
 * (anti-automation checks, the duplicate-email pre-check, the verification email) runs around
 * this, never `create()`'s admin-panel one (role assignment, admin audit/analytics). Grants no
 * role: the account is an `unverified` audience until `verifiedAt` is set, and that is computed,
 * not stored.
 */
export const registerSelfService = (data: SelfServiceSignupFields) => userRepository.create(data);

/** The fields an OAuth-vouched signup may set — see {@link registerFromOAuth}. */
export type OAuthSignupFields = Pick<
    UserDocument,
    | 'email'
    | 'username'
    | 'imageUrl'
    | 'thumbnailUrl'
    | 'verifiedAt'
    | 'active'
    | 'locale'
    | 'termsAcceptedAt'
    | 'termsVersion'
    | 'oauthAccounts'
>;

/**
 * An account minted from a federated identity — the provider vouches for it, so `verifiedAt` is
 * set at the call site and the account is a `customer` from its first request, the same way an
 * operator-created one is. Kept as a separate function from {@link registerSelfService} rather than
 * merged despite the identical one-line body: the two field sets are what actually matters, and a
 * caller passing the wrong one is exactly the mistake narrowing each exists to catch at compile time.
 */
export const registerFromOAuth = (data: OAuthSignupFields) => userRepository.create(data);

/**
 * Detach one provider from an account.
 *
 * @param session - the caller's transaction
 * @returns whether a link was removed; `false` when `provider` was never linked
 */
export const unlinkOAuthAccount = (
    userId: string,
    provider: string,
    session: ClientSession
): Promise<boolean> => userRepository.unlinkOAuthAccount(userId, provider, session);

/**
 * Attach a federated identity to an existing account.
 *
 * No check here: `account` has already verified the provider's claim (`friends/account.ts`).
 *
 * @param account - the identity to attach
 * @param session - the transaction that also deletes the link token
 * @returns whether the link was written; `false` when the account already holds that provider
 */
export const linkOAuthAccount = (
    userId: string,
    account: Parameters<typeof userRepository.linkOAuthAccount>[1],
    session: ClientSession
) => userRepository.linkOAuthAccount(userId, account, session);
