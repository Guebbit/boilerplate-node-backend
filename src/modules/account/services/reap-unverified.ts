/**
 * @module
 * The hourly end of an account whose address nobody confirmed, run by
 * `reap:unverified-accounts`: reminder mails, then the lock, then the erasure. Confirming opens it
 * again. One run, in order:
 *
 * Off:     delete days 0, so every open clock is forgotten and nothing else happens.
 * Let go:  a clock of a banned account, or one locked by somebody else.
 * Start:   an open, unconfirmed account without a date (also the first run on older accounts).
 * Remind:  one mail for every reminder day that has come.
 * Lock:    the lock date has come.
 * Erase:   the erasure date of a locked account has come.
 *
 * @see docs/understand/data-retention-accounts.md#never-confirmed-locked-then-erased
 */

import { type UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import { logger } from '@infrastructure/adapters/logger';
import { withTransaction } from '@infrastructure/runtime/database';
import { systemCallerContext } from '@kernel/permissions';
import { accountConfig, unverifiedClock, unverifiedEraseAt } from '../config';
import { recipientLocale, unverifiedReminderEmail } from '../emails';
import { mailRecipientRefusal } from '../mail-budget';
import { EMAIL_CHANGE_TOKEN_TYPE, EMAIL_VERIFY_TOKEN_TYPE } from '../token-types';
import { sendAccountMail } from './mail';
import { issueVerificationLink } from './verification';

/** What one run did, one account counted per step it took. */
export interface UnverifiedReapCounts {
    /** Accounts given their dates. */
    started: number;
    /** Reminder mails queued. */
    reminded: number;
    /** Accounts a step left alone: the mailbox budget was spent, or the account changed. */
    skipped: number;
    /** Accounts locked. */
    locked: number;
    /** Accounts erased. */
    erased: number;
    /** Accounts whose step threw; the next run retries. */
    failed: number;
}

/** What one account's step ended as. */
type Outcome = keyof UnverifiedReapCounts;

/**
 * One stage: every account in turn, one failure logged and counted without stopping the rest.
 *
 * @param counts - the run's totals, added to
 * @param accounts - what the stage read
 * @param step - what to do with one of them
 */
const stage = async (
    counts: UnverifiedReapCounts,
    accounts: UserDocument[],
    step: (user: UserDocument) => Promise<Outcome>
): Promise<void> => {
    for (const user of accounts)
        counts[
            await step(user).catch((error: unknown) => {
                logger.error({
                    message: 'Ending an unconfirmed account failed; it is retried next run.',
                    userId: user.id,
                    error
                });
                return 'failed' as const;
            })
        ] += 1;
};

/**
 * Claim the reminder and its new link in one transaction, so a mail never carries a link the
 * account does not hold.
 *
 * @returns the account after the claim with the link's token, or `undefined` when nothing was due
 */
const claimWithLink = (userId: string, now: Date) =>
    withTransaction(async (session) => {
        const account = await accountUserService.claimUnverifiedReminder(userId, now, session);
        if (!account?.unverifiedDueAt) return;

        const kind = account.pendingEmail ? EMAIL_CHANGE_TOKEN_TYPE : EMAIL_VERIFY_TOKEN_TYPE;
        const token = await issueVerificationLink(userId, kind, {
            session,
            // An email-change link proves only the address it was mailed to.
            address: account.pendingEmail,
            unverifiedDueAt: account.unverifiedDueAt
        });
        return { account, token, lockAt: account.unverifiedDueAt };
    });

/**
 * Mail one reminder. The mailbox budget comes first, so a refusal claims nothing and the next run
 * tries again while the clock goes on. The claim comes before the mail: a crash in between loses
 * one reminder, where the other order could send it twice.
 *
 * @param candidate - an account the reminder read returned
 * @param now - the run's moment
 */
const remind = async (candidate: UserDocument, now: Date): Promise<Outcome> => {
    const user = await accountUserService.findByIdWithPendingEmail(candidate.id);
    if (!user) return 'skipped';
    const address = user.pendingEmail ?? user.email;
    if (await mailRecipientRefusal(address, systemCallerContext('User'))) return 'skipped';

    const claimed = await claimWithLink(user.id, now);
    if (!claimed) return 'skipped';

    const { account, token, lockAt } = claimed;
    // Never the name: nobody has proven the mailbox, and a username is text its owner chose.
    await sendAccountMail(
        account.pendingEmail ?? account.email,
        unverifiedReminderEmail(
            recipientLocale(account.locale),
            token,
            account.pendingEmail ? 'email-change' : 'verify',
            lockAt,
            unverifiedEraseAt(lockAt),
            now
        )
    );
    return 'reminded';
};

/**
 * Warn, lock and erase every account whose address nobody confirmed, as its dates fall due.
 *
 * Needs every module's erase hooks registered and translations booted; the caller owns both, and
 * the job's lease.
 *
 * @returns how many accounts each step covered
 */
export const reapUnverifiedAccounts = async (): Promise<UnverifiedReapCounts> => {
    // App time, never the database's: the demo clock moves only the app's.
    const now = new Date();
    const counts: UnverifiedReapCounts = {
        started: 0,
        reminded: 0,
        skipped: 0,
        locked: 0,
        erased: 0,
        failed: 0
    };

    if (accountConfig().NODE_UNVERIFIED_DELETE_DAYS === 0) {
        await accountUserService.forgetUnverifiedClocks(true);
        logger.info({
            message: 'Unconfirmed-account job disabled (NODE_UNVERIFIED_DELETE_DAYS is 0).'
        });
        return counts;
    }

    await accountUserService.forgetUnverifiedClocks(false);
    await stage(counts, await accountUserService.findUnverifiedWithoutClock(), (user) =>
        accountUserService.startUnverifiedClock(user.id, unverifiedClock(now)).then(() => 'started')
    );
    await stage(counts, await accountUserService.findUnverifiedReminderDue(now), (user) =>
        remind(user, now)
    );
    const context = systemCallerContext('User');
    await stage(counts, await accountUserService.findUnverifiedToLock(now), (user) =>
        accountUserService
            .lockUnverified(user, unverifiedEraseAt(now), context, now)
            .then((locked) => (locked ? 'locked' : 'skipped'))
    );
    await stage(counts, await accountUserService.findUnverifiedToErase(now), (user) =>
        accountUserService
            .eraseUnverified(user, context, now)
            .then((erased) => (erased ? 'erased' : 'skipped'))
    );

    logger.info({ message: 'Unconfirmed-account run complete.', ...counts });
    return counts;
};
