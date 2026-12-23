/**
 * @module
 * The second step of a login: build the challenge, deliver a code against it, verify the code.
 * Stops short of minting a session, like `login` in `./login` —
 * `../controllers/post-login-2fa.ts` turns a verified challenge into cookies.
 */

import { t } from '@infrastructure/i18n';
import { type UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import {
    generateSuccess,
    generateReject,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { rejectDatabaseEnvelope } from '@infrastructure/http/errors';
import type { CallerContext } from '@types';
import { recordAudit } from '@infrastructure/observability/audit';
import type { MfaChallenge, TwoFactorDelivery } from '@types';
import { accountAuditActions } from '../audit';
import { issueToken, findLiveTokenEntry, findLiveToken, spendThen } from './tokens';
import { MFA_CHALLENGE_TOKEN_TYPE } from '../token-types';
import { epochOf, sessionEnded } from '../domain/epoch';
import {
    armedEntries,
    audited,
    deliverArmedCode,
    notifyBackupCodeUsed,
    summarize
} from './two-factor-outcomes';
import { verifyArmedFactor, settleVerdict } from './two-factor-lockout';
import { MINUTE_MS } from '@domain-primitives/time';

/**
 * How long an MFA login challenge lives when every armed factor is read off a device — long
 * enough to type six digits, no more. Exported for the deletion-restore claim check, which lives
 * as long.
 */
export const MFA_CHALLENGE_TTL_MS = 5 * MINUTE_MS;

/**
 * The same, for an account with a DELIVERED factor armed. Double, because the window now has to
 * cover an SMTP queue, a spam filter and a person switching apps — five minutes is a window a
 * legitimate user loses races against, and a challenge that expires mid-login reads as the app
 * being broken.
 *
 * Exported for `../rate-limits.ts`, which windows the two MFA challenge budgets to this same
 * lifetime — a window can never end before the challenge it bounds.
 */
export const MFA_CHALLENGE_DELIVERED_TTL_MS = 10 * MINUTE_MS;

/**
 * The `{ mfaRequired, challenge, ... }` body `POST /account/login` answers with, for an account
 * that has 2FA on. Built here rather than in the controller because the challenge's LIFETIME
 * depends on which methods are armed — a mailed code has to survive a round-trip that a code read
 * off a screen does not.
 *
 * The challenge itself is the SAME single-use, revocable, hashed-at-rest mechanism
 * `password-reset` and account-deletion confirmation use (`verificationtokens`), not a
 * JWT: `verifyLoginChallenge` spends it via `spendThen` on a right code, so a second
 * presentation of an already-answered challenge is refused outright, not merely re-checked.
 *
 * @param user - the account whose FIRST factor just checked out, with credentials loaded; its
 *   session epoch is stored on the challenge
 * @param amr - how that first factor was proven — `['pwd']` for a password login, `[provider]`
 *   for an OAuth one. Stored on the challenge so `verifyLoginChallenge` can hand it back once the
 *   second factor does too.
 * @returns the challenge payload, ready to send
 * @internal Mints a sign-in challenge with no password check; only the login doors may, so it stays off `twoFactorService`.
 */
export const buildLoginChallenge = (
    user: UserDocument,
    amr: readonly string[]
): Promise<MfaChallenge> => {
    const armed = armedEntries(user);
    const ttlMs = armed.some(({ handler }) => handler.delivers)
        ? MFA_CHALLENGE_DELIVERED_TTL_MS
        : MFA_CHALLENGE_TTL_MS;
    return issueToken(user.id, MFA_CHALLENGE_TOKEN_TYPE, ttlMs, { amr, epoch: epochOf(user) }).then(
        (token) => ({
            mfaRequired: true,
            challenge: token,
            expiresAt: new Date(Date.now() + ttlMs).toISOString(),
            methods: armed.map(({ handler }) => summarize(handler, user)),
            ...(armed[0] && { defaultMethod: armed[0].handler.name })
        })
    );
};

/**
 * `POST /account/login/2fa/send` — delivers a code for one armed method, against a live
 * challenge. Public, like the rest of the login flow, which is exactly why the cooldown is
 * enforced here and not only in the route's limiter: this endpoint sends mail on an
 * unauthenticated caller's say-so.
 *
 * @param challenge - the challenge token from the first login step
 * @param method - which armed delivered method to send through
 */
export const sendLoginCode = (
    challenge: string,
    method: string,
    context: CallerContext
): Promise<ResponseSuccess<TwoFactorDelivery> | ResponseReject> => {
    const outcome = findLiveToken(MFA_CHALLENGE_TOKEN_TYPE, challenge)
        .then<ResponseSuccess<TwoFactorDelivery> | ResponseReject>((user) => {
            if (!user) return generateReject(401, [t('account.two-factor.challenge-invalid')]);

            return deliverArmedCode(user, method, context);
        })
        .catch((error: unknown) => rejectDatabaseEnvelope('auth', error));

    return audited(outcome, context, accountAuditActions.AUTH_2FA_CODE_SENT, method);
};

/** What a verified challenge hands back to `postLoginTwoFactor` — the account, and how its FIRST factor was proven, for the session about to be minted. */
export interface VerifiedChallenge {
    user: UserDocument;
    amr: readonly string[];
    /** Whether the code that passed the challenge was a backup code: the login row says so. */
    byBackupCode: boolean;
}

/**
 * Right code: spend the challenge before minting anything. A wrong code leaves it live —
 * `mfaChallengeLimiter` bounds how often it can be tried. Only the request whose own write removed
 * it may mint: a concurrent twin is refused like a challenge that never existed.
 * @param user - the account the challenge names
 * @param amr - how the challenge's first factor was proven
 * @param challenge - the challenge token to spend
 * @param byBackupCode - whether a backup code passed it, which the owner is told about
 * @param context - the caller, whose locale is the fallback for that notice
 */
const redeemChallenge = (
    user: UserDocument,
    amr: VerifiedChallenge['amr'],
    challenge: string,
    byBackupCode: boolean,
    context: CallerContext
): Promise<ResponseSuccess<VerifiedChallenge> | ResponseReject> =>
    /**
     * No action of its own to commit with the spend: the second factor was already proven and
     * consumed, each by its own atomic write.
     */
    spendThen(MFA_CHALLENGE_TOKEN_TYPE, challenge, () => Promise.resolve(true)).then(
        (spentByThisRequest) =>
            spentByThisRequest
                ? accountUserService.persistTwoFactorMethods(user).then((saved) => {
                      if (byBackupCode) notifyBackupCodeUsed(saved, context, 'sign-in');
                      return generateSuccess({ user: saved, amr, byBackupCode });
                  })
                : generateReject(401, [t('account.two-factor.challenge-invalid')])
    );

/**
 * `POST /account/login/2fa` — the second step of a 2FA login. Verifies the challenge and the code
 * against the account it names, but does NOT mint a session — see the module doc. A challenge
 * that fails to verify (missing, wrong type, expired) and an account with no 2FA enabled both
 * answer 401: neither should tell a caller which one they hit.
 *
 * @param challenge - the challenge token from the first login step
 * @param code - a code from any armed method, or an unused backup code
 */
export const verifyLoginChallenge = (
    challenge: string,
    code: string,
    context: CallerContext
): Promise<ResponseSuccess<VerifiedChallenge> | ResponseReject> => {
    const outcome = findLiveTokenEntry(MFA_CHALLENGE_TOKEN_TYPE, challenge)
        .then<ResponseSuccess<VerifiedChallenge> | ResponseReject>((found) => {
            if (!found) return generateReject(401, [t('account.two-factor.challenge-invalid')]);
            const { user, entry } = found;
            /**
             * A challenge names how its first factor was proven; one without is refused rather
             * than defaulted to a password proof it never made.
             */
            if (!user.twoFactorEnabledAt || !entry.amr) return generateReject(401, []);
            const { amr } = entry;
            /**
             * The account ended its sessions since the password checked out: this sign-in rests
             * on a credential that no longer stands. Refused before any code is tried or spent.
             */
            if (sessionEnded(entry.epoch, user))
                return generateReject(401, [t('account.two-factor.challenge-invalid')]);

            return verifyArmedFactor(user, code, context).then((verdict) =>
                settleVerdict(verdict, user, (byBackupCode) =>
                    redeemChallenge(user, amr, challenge, byBackupCode, context)
                )
            );
        })
        .catch((error: unknown) => rejectDatabaseEnvelope('auth', error));

    /**
     * Failure only: a successful challenge is not itself a completed login — `postLoginTwoFactor`
     * fires `AUTH_LOGIN` once a session actually exists. Auditing success here too would claim a
     * login happened before it has.
     */
    return outcome.then((result) => {
        if (!result.success)
            recordAudit(context, {
                action: accountAuditActions.AUTH_2FA_CHALLENGE_FAILED,
                outcome: 'failure'
            });
        return result;
    });
};
