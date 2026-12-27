/**
 * @module
 * Asking for a password-set link: the public reset request, and the setup link an admin-created
 * account gets. Spending the link is `./password-reset`.
 */

import { accountConfig } from '../config';
import { cooldownRemaining } from '../cooldown';
import { resetRequestEmail, setupRequestEmail, greetableName, recipientLocale } from '../emails';
import { sendAccountMail } from './mail';
import { PASSWORD_RESET_TOKEN_TYPE, ACCOUNT_SETUP_TTL_MS } from '../token-types';
import { type UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import type { CallerContext } from '@types';
import { recordAudit } from '@infrastructure/observability/audit';
import { accountAuditActions } from '../audit';
import { authPasswordResetTotal } from '../metrics';
import { logger } from '@infrastructure/adapters/logger';
import type { ClientSession } from 'mongoose';
import { withTransaction } from '@infrastructure/runtime/database';
import { issueToken, tokenSentAt } from './tokens';

/**
 * Seconds between two reset mails for one account. A second request inside the window is skipped
 * SILENTLY (see {@link requestPasswordReset}): the same 200, nothing sent.
 */
export const RESET_REQUEST_SECONDS = 60;

/**
 * Whether this account was mailed a reset link inside the last {@link RESET_REQUEST_SECONDS}. The
 * anchor is the live reset token's own `sentAt`: {@link issueResetToken} keeps exactly one, minted
 * by the last send.
 *
 * @param user - the account
 */
const resetRecentlySent = (user: UserDocument): Promise<boolean> =>
    tokenSentAt(user.id, PASSWORD_RESET_TOKEN_TYPE).then(
        (sentAt) => cooldownRemaining(sentAt, RESET_REQUEST_SECONDS) > 0
    );

/**
 * Issue the account's ONE live password-reset token. Issuing replaces the previous one in a single
 * atomic upsert: without that, every request left another working link behind (5 a minute, about
 * 300 an hour for a victim), each valid for its full TTL, and two simultaneous requests could
 * leave two. Any other token (a session, an email-change link) is untouched.
 *
 * @param user - the account
 * @param session - the transaction the token commits with, if any
 * @returns the plaintext token, for the emailed link only
 * @internal Mints a password link for any account; only this module's flows may, so it stays off
 *   `accountService`.
 */
export const issueResetToken = (user: UserDocument, session?: ClientSession): Promise<string> =>
    /**
     * How long a reset link works: how long a stolen mailbox stays useful. Tunable because the safe
     * direction is SHORTER, and that trade against a user who reads mail on a delay is a
     * deployment's call, not this file's.
     */
    issueToken(user.id, PASSWORD_RESET_TOKEN_TYPE, accountConfig().NODE_PASSWORD_RESET_TTL_MS, {
        session
    });

/**
 * Issue the reset link only while the account still holds the address it was found by. `user` is a
 * copy loaded before: an email undo may have taken the address back since, and the link would go to
 * the address the owner has just refused. In one transaction with the read, so an undo committing
 * in between is a write conflict on the token and the read runs again.
 *
 * @param user - the account as found by the address
 * @returns the plaintext token, or `undefined` when the address is no longer the account's
 */
const issueResetTokenFor = (user: UserDocument): Promise<string | undefined> =>
    withTransaction((session) =>
        accountUserService
            .findByIdWithCredentials(user.id, session)
            .then((current) =>
                current?.email === user.email ? issueResetToken(current, session) : undefined
            )
    );

/**
 * Mint a reset link for a known account and queue its mail, unless one went out inside
 * {@link RESET_REQUEST_SECONDS}. Paced silently: a 429 would tell a stranger which addresses have
 * an account, the one thing the route's uniform 200 exists to hide. Nothing is sent and nothing is
 * minted on a skip, so the link already mailed stays the live one. Nothing is sent either when
 * the account has left that address since it was found.
 *
 * @param user - the account the address belongs to
 * @param context - the caller, for the mail's locale fallback
 * @returns `true` when a mail was queued
 */
const mailResetLink = (user: UserDocument, context: CallerContext): Promise<boolean> =>
    resetRecentlySent(user).then((recent) => {
        if (recent) return false;

        return issueResetTokenFor(user).then((token) => {
            if (token === undefined) return false;
            /**
             * The account's own language, so the email matches the rest of what this user
             * receives from us rather than the browser that happened to submit the form. The
             * copy is finished before the job is published, so the worker needs no locale.
             */
            const mail = resetRequestEmail(
                recipientLocale(user.locale, context),
                greetableName(user, user.email),
                token
            );
            // Urgent: a token-bearing link the user is actively waiting on.
            // eslint-disable-next-line @typescript-eslint/no-floating-promises -- sendAccountMail never rejects (enqueueEmail logs its own failure)
            void sendAccountMail(user.email, mail, { urgent: true });
            return true;
        });
    });

/**
 * Issue a password-reset token and deliver it — or silently do nothing for an unregistered
 * address. The silence is the feature: `POST /account/password/reset` always answers 200, so the
 * response can't be used to enumerate registered addresses.
 *
 * Audit:    `AUTH_PASSWORD_RESET_REQUESTED` fires unconditionally, for the same reason. A row
 *           present only for a real address would leak what the response hides, and a DB
 *           failure below still counts as an attempt.
 * Paced:    a request within {@link RESET_REQUEST_SECONDS} of the last mail to the same account
 *           is skipped the same way: same 200, no mail, no new token, `false` for the metric.
 * Metric:   counted here, because the controller does not wait for the outcome. The boolean
 *           return serves tests and is never a client-visible refusal.
 * Token:    like the restore link of `scheduleAccountDeletion` (`./account-deletion.ts`), its
 *           value never leaves its own file.
 *
 * @returns `true` when a mail was queued, `false` when the address has no account or the lookup
 *   failed. Never rejects.
 */
export const requestPasswordReset = (
    email: string | undefined,
    context: CallerContext
): Promise<boolean> => {
    const attempt = email
        ? accountUserService
              .findByEmail(email)
              .then((user) => (user ? mailResetLink(user, context) : false))
        : Promise.resolve(false);

    /**
     * Fail closed: a rejected lookup still answers `false` and still records the attempt, so
     * neither the response nor the trail can be used to tell "no such account" from "something
     * broke" apart.
     */
    return attempt
        .catch((error: unknown) => {
            /**
             * Swallowed from the CLIENT's side on purpose, never from the operator's: this runs
             * detached from the response, so a log line is the only place a broken reset path shows.
             */
            logger.error({ message: 'A password reset request failed.', error });
            return false;
        })
        .then((sent) => {
            authPasswordResetTotal.inc({ status: sent ? 'success' : 'failure' });
            recordAudit(context, {
                action: accountAuditActions.AUTH_PASSWORD_RESET_REQUESTED,
                actorUserId: 'anonymous',
                actorRole: 'anonymous',
                outcome: 'success'
            });
            return sent;
        });
};

/**
 * Issue a password-set token for an admin-created user with no password, and deliver it. Only
 * caller: `users`' `USER_SETUP_REQUESTED` event — no `CallerContext`, so nothing to audit here
 * (already recorded as `ADMIN_USER_CREATED` in `users/services/create.ts`). Same token type as the
 * reset, so one live link stays the rule, but it lives {@link ACCOUNT_SETUP_TTL_MS}. The mail copy
 * differs too, see {@link setupRequestEmail}.
 *
 * The mail goes to the address read when the link is made. That read does not lock the account, so a
 * change committing at the same moment can still leave the mail with the old address. An account
 * deleted before the event fires is dropped: nobody is left to email.
 *
 * @param userId - the new account
 */
export const requestAccountSetup = (userId: string): Promise<void> =>
    withTransaction((session) =>
        accountUserService.findByIdWithCredentials(userId, session).then((user) =>
            user
                ? issueToken(user.id, PASSWORD_RESET_TOKEN_TYPE, ACCOUNT_SETUP_TTL_MS, {
                      session
                  }).then((token) => ({ user, token }))
                : undefined
        )
    ).then((issued) => {
        if (!issued) return;
        const { user, token } = issued;
        const mail = setupRequestEmail(
            recipientLocale(user.locale),
            greetableName(user, user.email),
            token
        );
        // Urgent: the new user cannot sign in without this link, so it is not a notification.
        // eslint-disable-next-line @typescript-eslint/no-floating-promises -- sendAccountMail never rejects (enqueueEmail logs its own failure)
        void sendAccountMail(user.email, mail, { urgent: true });
    });
