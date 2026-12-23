/**
 * @module
 * Managing second factors: status, enrolling a method, arming it, removing one or all, and
 * minting backup codes. Which entry to load and when the account flag flips live here;
 * each method's own rules are `../two-factor/registry`.
 */

import { t } from '@infrastructure/i18n';
import { Types } from 'mongoose';
import {
    type PendingAuthenticator,
    type TwoFactorMethodRecord,
    type UserDocument
} from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import { accessService } from '@modules/access';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { announceInTransaction } from '@kernel/outbox';
import { withTransaction } from '@infrastructure/runtime/database';
import { MINUTE_MS } from '@domain-primitives/time';
import {
    generateSuccess,
    generateReject,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { rejectDatabaseEnvelope } from '@infrastructure/http/errors';
import { isLostRace } from '@infrastructure/persistence/versioning';
import type { CallerContext } from '@types';
import type {
    TwoFactorBackupCodesRegenerated,
    TwoFactorConfirmed,
    TwoFactorDelivery,
    TwoFactorSetup,
    TwoFactorStatus
} from '@types';
import { accountAuditActions } from '../audit';
import { revokeFor } from './revocation';
import { ACCOUNT_AUTHENTICATOR_REMOVED } from '../events';
import {
    availableTwoFactorMethods,
    cleanTypedCode,
    decryptTotpSecret,
    deliveryCooldownRemaining,
    generateBackupCodes,
    generateBackupCodeSalt,
    hashBackupCodes,
    MFA_MAX_TOTAL_FAILURES,
    twoFactorMethod,
    verifyTotpCode,
    type TwoFactorMethodHandler
} from '../two-factor';
import {
    armedEntries,
    audited,
    deliverArmedCode,
    notifyChange,
    tooSoon,
    rejectWrongCode,
    summarize,
    type ProofNote
} from './two-factor-outcomes';
import { verifyArmedFactor, settleVerdict, withVerifiedCode } from './two-factor-lockout';
import { loadCurrentAccount, withOwnAccount, type Epoched } from './caller';

/** This account's entry for one method, created empty if it has never had one. */
const entryFor = (user: UserDocument, method: string): TwoFactorMethodRecord => {
    const existing = user.twoFactorMethods.find((candidate) => candidate.method === method);
    if (existing) return existing;
    user.twoFactorMethods.push({ method });
    /**
     * Read back rather than reusing the literal: Mongoose hydrates a pushed entry into a
     * subdocument, and the handler about to mutate it needs that one, not the plain object.
     */
    return user.twoFactorMethods.at(-1)!;
};

/** Whether an entry is an armed authenticator app — the factor a staff role is gated on. */
const isArmedAuthenticator = (entry: TwoFactorMethodRecord): boolean =>
    entry.method === 'totp' && Boolean(entry.enrolledAt);

/**
 * How long a new authenticator app may wait for its confirm before the replace must start again.
 * A person scanning a QR code and typing six digits needs minutes; a secret left lying around
 * for longer is a secret nobody is about to confirm.
 */
const PENDING_AUTHENTICATOR_TTL_MS = 10 * MINUTE_MS;

/**
 * Write a removal of factors and announce, in the SAME transaction, that a staff member's
 * authenticator app is gone. Said only when the LAST app of an account that holds a staff role
 * went. Nothing subscribes on core: the keys they created keep their fixed rules.
 *
 * The roles are read BEFORE the update, inside the callback, and the loaded copy is adopted only
 * after the commit: a retried callback plans the same write again and finds the copy unsettled.
 * A failing outbox insert aborts the removal with it, so the factor stays armed and no event exists.
 * The session epoch moves in the same transaction, so a removal can never land with old sessions live.
 *
 * @param user - the account after the removal, still unsettled
 * @param options - the write's instructions: what was dropped, whether to discard the codes
 * @param hadAuthenticator - whether it held an armed authenticator app before
 * @returns the epoch the removal stored
 */
const writeRemoval = (
    user: UserDocument,
    options: { dropped: readonly string[] | 'all'; discardCodesIfDisarmed: true },
    hadAuthenticator: boolean,
    sessionEpoch: number | undefined
): Promise<number> => {
    const lostAuthenticator =
        hadAuthenticator && user.twoFactorMethods.every((entry) => !isArmedAuthenticator(entry));

    return announceInTransaction(
        (session) =>
            loadCurrentAccount(user.id, sessionEpoch, session)
                .then(() =>
                    lostAuthenticator
                        ? accessService
                              .rolesOf(user.id, DEPLOYMENT_TENANT_ID)
                              .then(({ tenant, platform }) => tenant !== null || platform !== null)
                        : false
                )
                .then((staff) =>
                    accountUserService
                        .bumpSessionEpoch(user.id, new Date(), session)
                        .then((epoch) =>
                            accountUserService
                                .writeTwoFactorOutcome(user, options, session)
                                .then((outcome) => ({ outcome, staff, epoch }))
                        )
                ),
        ({ staff }) =>
            staff
                ? {
                      name: ACCOUNT_AUTHENTICATOR_REMOVED,
                      payload: { userId: user.id },
                      aggregateId: user.id
                  }
                : []
    ).then(({ outcome, epoch }) => {
        accountUserService.adoptTwoFactorOutcome(user, outcome, options);
        return epoch.getTime();
    });
};

/**
 * `GET /account/2fa` — what this account has armed and what it could still add.
 *
 * @param userId - the caller
 */
export const twoFactorStatus = (
    userId: string
): Promise<ResponseSuccess<TwoFactorStatus> | ResponseReject> =>
    withOwnAccount(userId, (user) => {
        /**
         * Armed ones only: an entry that has a pending code but no `enrolledAt` is an
         * enrollment in progress, and listing it would show a factor login does not ask for.
         */
        const enrolled = armedEntries(user);
        const enrolledNames = new Set(enrolled.map(({ handler }) => handler.name));

        return generateSuccess({
            enabled: Boolean(user.twoFactorEnabledAt),
            methods: enrolled.map(({ handler, entry }) => ({
                ...summarize(handler, user),
                ...(entry.enrolledAt && { enrolledAt: entry.enrolledAt.toISOString() })
            })),
            available: availableTwoFactorMethods()
                .filter((handler) => !enrolledNames.has(handler.name))
                .map((handler) => ({
                    ...summarize(handler, user),
                    ...handler.eligibility(user)
                })),
            backupCodesRemaining: user.twoFactorBackupCodes.length,
            // Present only at the stop, never null: the app and emailed codes are skipped, not removed.
            ...(user.mfaTotalFailures >= MFA_MAX_TOTAL_FAILURES && { factorsOff: true as const })
        });
    }).catch((error: unknown) => rejectDatabaseEnvelope('auth', error));

/**
 * `POST /account/2fa/methods/{method}/setup` — starts, or restarts, one method's enrollment.
 * Restarting an armed authenticator app disarms nothing: the new secret waits beside the old one
 * (`pendingAuthenticator`) until the confirm swaps it in, so a replace abandoned halfway leaves the
 * app that works. A delivered method that is armed cannot be replaced at all (422): its code goes
 * to the same address either way, so there is nothing to swap. This is the "lost my phone but still
 * have my session" path, which is why the route demands fresh critical auth.
 *
 * @param userId - the caller, already fresh-auth'd by the route guard
 * @param method - the wire name from the path
 * @param code - a code from an armed factor, or a backup code; required once any factor is armed
 * @param context - caller context; a delivered method needs its locale for the mail
 */
export const setupTwoFactorMethod = (
    userId: string,
    method: string,
    code: string | undefined,
    context: CallerContext
): Promise<ResponseSuccess<TwoFactorSetup> | ResponseReject> => {
    const handler = twoFactorMethod(method);
    if (!handler)
        return Promise.resolve(generateReject(404, [t('account.two-factor.unknown-method')]));

    const proof: ProofNote = { byBackupCode: false };
    const outcome = withOwnAccount(userId, (user) => {
        const eligibility = handler.eligibility(user);
        if (!eligibility.enrollable)
            return generateReject(422, [
                eligibility.reason ?? t('account.two-factor.unknown-method')
            ]);

        // Before any code is checked, so refusing costs the person no wrong-code attempt.
        if (handler.delivers && armedEntries(user).some((armed) => armed.handler === handler))
            return generateReject(422, [t('account.two-factor.email-already-armed')]);

        /**
         * The first factor needs only the fresh password the route demands: there is nothing
         * to prove yet, and a backup code is what an account that lost its phone has.
         */
        if (armedEntries(user).length === 0) return beginSetup(user, handler, context);

        /**
         * Once anything is armed, changing the factors needs a factor (or a backup code), so
         * a stolen-but-fresh session cannot swap out the very thing it would have to pass.
         */
        if (!code) return generateReject(422, [t('account.two-factor.code-required')]);
        return verifyArmedFactor(user, code, context).then((verdict) =>
            settleVerdict(verdict, user, (byBackupCode) => {
                proof.byBackupCode = byBackupCode;
                return beginSetup(user, handler, context);
            })
        );
    }).catch((error: unknown) => rejectDatabaseEnvelope('auth', error));

    return audited(outcome, context, accountAuditActions.AUTH_2FA_SETUP, method, proof);
};

/**
 * A new authenticator secret for an account that already has one armed: the handler mints it into
 * a scratch entry, and it is parked as `pendingAuthenticator` beside the armed `totp` entry, which
 * is left exactly as it was. A second restart replaces the pending secret.
 */
const beginReplace = (
    user: UserDocument,
    handler: TwoFactorMethodHandler,
    context: CallerContext
): Promise<ResponseSuccess<TwoFactorSetup> | ResponseReject> => {
    // Its own id is the AAD the secret is encrypted under, and the id the armed entry takes over.
    const scratch: TwoFactorMethodRecord = { _id: new Types.ObjectId(), method: handler.name };

    return handler.setup(user, scratch, context).then((payload) =>
        accountUserService
            // `_id` and `secret`: set just above, and by the authenticator handler on the entry it is handed.
            .setPendingAuthenticator(
                user,
                { _id: scratch._id!, secret: scratch.secret! },
                new Date()
            )
            .then(() => generateSuccess(payload))
            // The app was removed (or the account went) since the code check: nothing is left to replace.
            .catch((error: unknown) => {
                if (!isLostRace(error)) throw error;
                return generateReject(422, [t('account.two-factor.not-enabled')]);
            })
    );
};

/**
 * The enrollment itself, once the caller is allowed to start one: honour the send cooldown, and
 * let the handler mint its pending secret or code. A method that is not armed yet is restarted in
 * place. An armed authenticator app is not touched: see {@link beginReplace}. Runs after a code
 * was verified, so a cooldown left by the very code that proved the caller (a mailed one, now
 * spent) no longer counts.
 */
const beginSetup = (
    user: UserDocument,
    handler: TwoFactorMethodHandler,
    context: CallerContext
): Promise<ResponseSuccess<TwoFactorSetup> | ResponseReject> => {
    if (
        user.twoFactorMethods.some(
            (candidate) => candidate.method === handler.name && candidate.enrolledAt
        )
    )
        return beginReplace(user, handler, context);

    const entry = entryFor(user, handler.name);
    const wait = handler.delivers ? deliveryCooldownRemaining(entry) : 0;
    if (wait > 0) return Promise.resolve(tooSoon(wait));

    accountUserService.clearDeliveredCode(entry);

    return handler.setup(user, entry, context).then((payload) => {
        // The armed flag is derived by the write itself, from the entries as stored.
        return accountUserService
            .persistTwoFactorMethods(user)
            .then(() => generateSuccess(payload));
    });
};

/**
 * `POST /account/2fa/methods/{method}/send` — delivers a code for one ARMED delivered method to a
 * signed-in caller, so an account whose only factor is delivered can prove itself before changing
 * its factors without spending a backup code. It also re-sends the code of a delivered method
 * whose enrolment is still pending, while that code is live: the enrolment screen's resend. An
 * expired or burned code answers "start again".
 *
 * @param userId - the caller, already fresh-auth'd by the route guard
 * @param method - the wire name from the path
 * @param context - caller context; the mail needs its locale
 */
export const sendMethodCode = (
    userId: string,
    method: string,
    context: CallerContext
): Promise<ResponseSuccess<TwoFactorDelivery> | ResponseReject> => {
    if (!twoFactorMethod(method))
        return Promise.resolve(generateReject(404, [t('account.two-factor.unknown-method')]));

    const outcome = withOwnAccount(userId, (user) => {
        return deliverArmedCode(user, method, context, { pending: true });
    }).catch((error: unknown) => rejectDatabaseEnvelope('auth', error));

    return audited(outcome, context, accountAuditActions.AUTH_2FA_CODE_SENT, method);
};

/**
 * `POST /account/2fa/methods/{method}/confirm` — arms the pending method against a code the
 * caller has demonstrably received. Backup codes are returned when the account held none when the
 * method was armed, in the clear exactly once; a method armed beside existing codes mints none,
 * since they recover the account rather than the method.
 *
 * @param userId - the caller
 * @param method - the wire name from the path
 * @param code - the code for this method; a backup code is not accepted here
 */
export const confirmTwoFactorMethod = (
    userId: string,
    method: string,
    code: string,
    context: CallerContext
): Promise<Epoched<TwoFactorConfirmed> | ResponseReject> => {
    const handler = twoFactorMethod(method);
    if (!handler)
        return Promise.resolve(generateReject(404, [t('account.two-factor.unknown-method')]));

    const typed = cleanTypedCode(code);
    const outcome = withOwnAccount(userId, (user) => {
        // A replace in progress is confirmed against the pending secret, never the armed entry.
        if (user.pendingAuthenticator && handler.name === AUTHENTICATOR_METHOD)
            return confirmReplace(
                user,
                user.pendingAuthenticator,
                typed,
                context.sessionEpoch
            ).then((swapped) => {
                if (swapped.success) notifyChange(user, 'enrolled', method, context);
                return swapped;
            });

        const entry = user.twoFactorMethods.find((candidate) => candidate.method === method);
        if (!entry || entry.enrolledAt)
            return generateReject(422, [t('account.two-factor.setup-not-started')]);

        return handler
            .verify(user, entry, typed)
            .then<Epoched<TwoFactorConfirmed> | ResponseReject>((check) =>
                check === 'matched'
                    ? armMethod(user, entry, context.sessionEpoch).then((armed) => {
                          notifyChange(user, 'enrolled', method, context);
                          return armed;
                      })
                    : rejectWrongCode(user)
            );
    }).catch((error: unknown) => rejectDatabaseEnvelope('auth', error));

    return audited(outcome, context, accountAuditActions.AUTH_2FA_ENROLLED, method);
};

/** The wire name of the authenticator-app method — the one a replace can be in progress for. */
const AUTHENTICATOR_METHOD = 'totp';

/**
 * A first backup-code set for an account that holds none, with the form the write stores.
 * "The account has no recovery left", not "this is the first factor": the two differ after a
 * re-enrollment, and after the tenth code has been spent. Either way the answer is the same: an
 * account with a second factor and no way back in is the state to avoid.
 */
const mintIfNone = (user: UserDocument) => {
    if (user.twoFactorBackupCodes.length > 0) return undefined;
    const backupCodes = generateBackupCodes();
    const salt = generateBackupCodeSalt();
    return { backupCodes, salt, stored: { salt, digests: hashBackupCodes(backupCodes, salt) } };
};

/**
 * What the caller gets once a method is armed: the method, and the backup codes only when this
 * request's own set is the one that landed (another confirm's codes are the ones that work).
 */
const armedResponse = (
    method: string,
    minted: ReturnType<typeof mintIfNone>,
    stored: { backupCodeSalt?: string; backupCodeCount: number }
): ResponseSuccess<TwoFactorConfirmed> =>
    generateSuccess({
        method,
        ...(minted && stored.backupCodeSalt === minted.salt && { backupCodes: minted.backupCodes }),
        backupCodesRemaining: stored.backupCodeCount
    });

/**
 * Mark one verified entry as armed and answer with what the caller gets to see once.
 * Split out of `confirmTwoFactorMethod` only to keep that function's nesting inside three levels.
 */
const armMethod = (
    user: UserDocument,
    entry: TwoFactorMethodRecord,
    sessionEpoch: number | undefined
): Promise<Epoched<TwoFactorConfirmed>> => {
    const minted = mintIfNone(user);
    // Stored only if the account still has no code when the write lands: two first confirms mint one set.
    const options = { ...(minted && { mintCodes: minted.stored }) };

    entry.enrolledAt = new Date();

    // The epoch moves in the factor's own transaction: a second write failing cannot leave old sessions live.
    return withTransaction((session) =>
        loadCurrentAccount(user.id, sessionEpoch, session)
            .then(() => accountUserService.bumpSessionEpoch(user.id, new Date(), session))
            .then((epoch) =>
                accountUserService
                    .writeTwoFactorOutcome(user, options, session)
                    .then((stored) => ({ stored, epoch }))
            )
    ).then(({ stored, epoch }) => {
        accountUserService.adoptTwoFactorOutcome(user, stored, options);
        return revokeFor('two-factor-change', user.id).then(() => ({
            ...armedResponse(entry.method, minted, stored),
            epoch: epoch.getTime()
        }));
    });
};

/**
 * Confirm a replace: verify the code against the PENDING secret (no replay mark yet: that secret
 * has never been used), then swap it in for the armed app in one filtered write. A pending secret
 * older than ten minutes, or older than the account's session epoch, is refused like one that was
 * never started. The swap moves the epoch, so every other session ends with it.
 *
 * @param typed - the code, already cleaned
 */
const confirmReplace = (
    user: UserDocument,
    pending: PendingAuthenticator,
    typed: string,
    sessionEpoch: number | undefined
): Promise<Epoched<TwoFactorConfirmed> | ResponseReject> => {
    const now = new Date();
    const notBefore = new Date(now.getTime() - PENDING_AUTHENTICATOR_TTL_MS);
    const stale =
        pending.startedAt <= notBefore ||
        (user.tokensValidAfter !== undefined && pending.startedAt < user.tokensValidAfter);
    if (stale)
        return Promise.resolve(generateReject(422, [t('account.two-factor.setup-not-started')]));

    return verifyTotpCode(decryptTotpSecret(pending.secret, String(pending._id)), typed).then(
        (result) => {
            if (!result.valid || result.timeStep === undefined) return rejectWrongCode(user);

            const minted = mintIfNone(user);
            const { timeStep } = result;
            // The swap and the epoch move commit together, or neither does.
            return withTransaction((session) =>
                loadCurrentAccount(user.id, sessionEpoch, session)
                    .then(() =>
                        accountUserService.swapAuthenticator(
                            user,
                            {
                                pendingId: String(pending._id),
                                notBefore,
                                step: timeStep,
                                ...(minted && { mintCodes: minted.stored })
                            },
                            session
                        )
                    )
                    .then((stored) =>
                        stored
                            ? accountUserService
                                  .bumpSessionEpoch(user.id, new Date(), session)
                                  .then((epoch) => ({ stored, epoch }))
                            : undefined
                    )
            ).then((swapped) =>
                swapped
                    ? revokeFor('two-factor-change', user.id).then(() => ({
                          ...armedResponse(AUTHENTICATOR_METHOD, minted, swapped.stored),
                          epoch: swapped.epoch.getTime()
                      }))
                    : generateReject(422, [t('account.two-factor.setup-not-started')])
            );
        }
    );
};

/**
 * `POST /account/2fa/methods/{method}/remove` — drops one factor and leaves the rest armed. Removing
 * the last one turns 2FA off, backup codes included, exactly as {@link disableTwoFactor} would.
 *
 * @param userId - the caller
 * @param method - the wire name from the path
 * @param code - a code from any armed method, or an unused backup code
 */
export const removeTwoFactorMethod = (
    userId: string,
    method: string,
    code: string,
    context: CallerContext
): Promise<Epoched<undefined> | ResponseReject> => {
    /**
     * A method this deployment does not run is absent, not "not enabled" — the same 404 setup and
     * confirm answer, and the one the contract declares for this path.
     */
    if (!twoFactorMethod(method))
        return Promise.resolve(generateReject(404, [t('account.two-factor.unknown-method')]));

    /**
     * Set by the precondition, consumed by onMatch: withVerifiedCode always runs the precondition
     * to completion before onMatch, so this is never read before it is written.
     */
    let enrolledIndex = -1;

    const proof: ProofNote = { byBackupCode: false };
    const outcome = withVerifiedCode(
        userId,
        code,
        context,
        (user) => {
            enrolledIndex = user.twoFactorMethods.findIndex(
                (candidate) => candidate.method === method && candidate.enrolledAt
            );
            return enrolledIndex === -1
                ? generateReject(422, [t('account.two-factor.not-enabled')])
                : undefined;
        },
        (user) => {
            const hadAuthenticator = user.twoFactorMethods.some((entry) =>
                isArmedAuthenticator(entry)
            );
            user.twoFactorMethods.splice(enrolledIndex, 1);
            // A removed app takes the replace waiting beside it along.
            if (method === 'totp') user.pendingAuthenticator = undefined;

            /**
             * Named, because the copy no longer holds the entry the write has to remove.
             * Turning 2FA off with the last factor takes the backup codes with it: they
             * recover a factor that no longer exists.
             */
            return writeRemoval(
                user,
                { dropped: [method], discardCodesIfDisarmed: true },
                hadAuthenticator,
                context.sessionEpoch
            ).then((epoch) =>
                revokeFor('two-factor-change', user.id).then(() => {
                    // Removing the last factor is 2FA going off: say that, not just "a method left".
                    notifyChange(
                        user,
                        user.twoFactorEnabledAt ? 'removed' : 'disabled',
                        method,
                        context
                    );
                    return { ...generateSuccess(undefined), epoch };
                })
            );
        },
        proof
    );

    return audited(outcome, context, accountAuditActions.AUTH_2FA_DISABLED, method, proof);
};

/**
 * `POST /account/2fa/disable` — turns the whole feature off. Requires fresh critical auth (the route
 * guard) AND a valid code: disabling from a stolen-but-fresh session is otherwise the cheapest
 * way around the whole feature.
 *
 * @param userId - the caller
 * @param code - a code from any armed method, or an unused backup code
 */
export const disableTwoFactor = (
    userId: string,
    code: string,
    context: CallerContext
): Promise<Epoched<undefined> | ResponseReject> => {
    const proof: ProofNote = { byBackupCode: false };
    const outcome = withVerifiedCode(
        userId,
        code,
        context,
        (user) =>
            user.twoFactorEnabledAt
                ? undefined
                : generateReject(422, [t('account.two-factor.not-enabled')]),
        (user) => {
            const hadAuthenticator = user.twoFactorMethods.some((entry) =>
                isArmedAuthenticator(entry)
            );
            user.twoFactorMethods = [];
            user.pendingAuthenticator = undefined;
            return writeRemoval(
                user,
                { dropped: 'all', discardCodesIfDisarmed: true },
                hadAuthenticator,
                context.sessionEpoch
            ).then((epoch) =>
                revokeFor('two-factor-change', user.id).then(() => {
                    notifyChange(user, 'disabled', '', context);
                    return { ...generateSuccess(undefined), epoch };
                })
            );
        },
        proof
    );

    return audited(outcome, context, accountAuditActions.AUTH_2FA_DISABLED, 'all', proof);
};

/**
 * `POST /account/2fa/backup-codes` — mints a fresh set of `BACKUP_CODE_COUNT` codes and discards
 * whatever was left of the old set, right down to a code {@link verifyAnyFactor} just spent to
 * prove the caller: the replacement makes that spend moot. Requires fresh critical auth (the route
 * guard) AND a valid code, same reasoning {@link disableTwoFactor} gives.
 *
 * @param userId - the caller
 * @param code - a code from any armed method, or an unused backup code
 */
export const regenerateBackupCodes = (
    userId: string,
    code: string,
    context: CallerContext
): Promise<ResponseSuccess<TwoFactorBackupCodesRegenerated> | ResponseReject> => {
    const proof: ProofNote = { byBackupCode: false };
    const outcome = withVerifiedCode(
        userId,
        code,
        context,
        (user) =>
            user.twoFactorEnabledAt
                ? undefined
                : generateReject(422, [t('account.two-factor.not-enabled')]),
        (user) => {
            const backupCodes = generateBackupCodes();
            const salt = generateBackupCodeSalt();
            user.twoFactorBackupCodeSalt = salt;
            user.twoFactorBackupCodes = hashBackupCodes(backupCodes, salt);
            // Adopted after the commit, so a retried callback finds the copy unsettled and writes again.
            return withTransaction((session) =>
                loadCurrentAccount(user.id, context.sessionEpoch, session).then(() =>
                    accountUserService.writeTwoFactorOutcome(user, {}, session)
                )
            ).then((stored) => {
                accountUserService.adoptTwoFactorOutcome(user, stored, {});
                notifyChange(user, 'codes-regenerated', '', context);
                return generateSuccess({
                    backupCodes,
                    backupCodesRemaining: user.twoFactorBackupCodes.length
                });
            });
        },
        proof
    );

    return audited(
        outcome,
        context,
        accountAuditActions.AUTH_2FA_BACKUP_CODES_REGENERATED,
        'all',
        proof
    );
};
