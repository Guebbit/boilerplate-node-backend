/**
 * @module
 * The `account` end of the shared kernel, read side: named lookups over `userRepository`.
 */

import type { ClientSession } from 'mongoose';
import { ConflictError } from '@infrastructure/http/errors';
import { userRepository } from '../repository';

/**
 * `account` end of the one domain-primitives relationship in this repo: the User document it
 * authenticates, resets, links to OAuth, and 2FA-protects. Read-only
 * lookups below are still thin pass-throughs to `userRepository`, named for the question they
 * answer. WRITES are not: a raw `save`/`build`/`create`/`findOneWithCredentials(where)` published
 * on the barrel is a write (or an arbitrary-filter read) handle any future sibling could import
 * and use for anything, not only `account`. Every write operation below enforces what the
 * document requires by construction instead — it takes only the fields its one caller actually
 * has, and does only the one mutation its name promises.
 */

/** An authenticatable account by id — `active`/soft-delete already excluded by the query. */
export const findAuthenticatableById = (id: string) => userRepository.findAuthenticatableById(id);

/**
 * The hydrated document with every `select: false` field loaded (password, tokens, 2FA).
 * With a `session`, the read joins that transaction.
 */
export const findByIdWithCredentials = (id: string, session?: ClientSession) =>
    userRepository.findByIdWithCredentials(id, session);

/**
 * The credentialed account attempting an email/password login, `select: false` fields (the
 * password hash) included. A deactivated or soft-deleted account is excluded by the query itself,
 * except an owner-scheduled deletion still inside its grace: that one is returned so the sign-in
 * can offer the restore, and the caller must tell the two apart (`isAuthenticatable`, `isRestorable`).
 */
export const findForLogin = (email: string) =>
    userRepository.findForSignInByEmail(email, new Date());

/**
 * The credentialed account already linked to this federated identity, if any — `select: false`
 * fields included because a caller may need to build a 2FA login challenge off
 * `user.twoFactorMethods` right after. Filtered like {@link findForLogin}: a deactivated or
 * soft-deleted account must not walk straight into a session through a provider it linked before
 * either happened, while an owner-scheduled deletion inside its grace is returned for the restore.
 */
export const findByOAuthIdentity = (provider: string, providerId: string) =>
    userRepository.findForSignInByOAuthIdentity(provider, providerId, new Date());

/**
 * Read where the pending change matters (`GET /account`, the email-change and sign-in views):
 * `pendingEmail` is `select: false`, and this loads it.
 */
export const findByIdWithPendingEmail = (id: string) => userRepository.findByIdWithPendingEmail(id);

/**
 * The request-time collision check, a reserved address included; the unique indexes do the
 * swap-time check.
 */
export const emailOrPendingEmailTaken = (email: string, excludingId: string) =>
    userRepository.emailOrPendingEmailTaken(email, excludingId);

/**
 * Whether this email is some account's, or reserved for its undo — the pre-check of every door
 * that makes an account.
 */
export const emailTaken = (email: string): Promise<boolean> => userRepository.emailTaken(email);

/** A write wanted an address that is taken or reserved; the response layer answers 409. */
export class EmailTakenError extends ConflictError {
    /** What logs and `error.name` print. */
    override name = 'EmailTakenError';
}

/**
 * {@link emailTaken} inside a write's transaction. The unique index guards a current address only,
 * so every write that gives an account a new one asks this first: it is what keeps a reserved
 * address reserved.
 *
 * @param email - the address, already normalised
 * @param session - the write's transaction
 * @throws {EmailTakenError} when the address is taken or reserved
 */
export const refuseTakenEmail = (email: string, session: ClientSession): Promise<void> =>
    userRepository.emailTaken(email, session).then((taken) => {
        if (taken) throw new EmailTakenError('Already exists');
    });
