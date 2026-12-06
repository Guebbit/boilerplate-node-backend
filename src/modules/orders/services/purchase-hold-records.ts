/**
 * @module
 * The purchase hold's records: a protective pause on checkout for one account, so a person steps in
 * before a bot or a loop does damage. Set by staff (`setPurchaseHold`) or by the shop itself after
 * repeated buyer cancellations (`takeAutomaticPurchaseHold`, called from `./purchase-hold`, which
 * owns the count).
 *
 * Reads are free of side effects; a hold is "in force" only while `until` is in the future, so an
 * expired one needs no sweep. It never blocks paying an existing order, cancelling, a withdrawal,
 * a return, or the account's own data rights: checkout is the only door that asks.
 *
 * @see docs/modules/orders.md#the-purchase-hold
 */

import { logger } from '@infrastructure/adapters/logger';
import { enqueueEmail } from '@infrastructure/adapters/mailer';
import { getDefaultLocale, t } from '@infrastructure/i18n';
import {
    fieldError,
    generateReject,
    generateSuccess,
    type ResponseReject,
    type ResponseSuccess
} from '@infrastructure/http/response';
import { recordAudit } from '@infrastructure/observability/audit';
import {
    buildPaginatedMeta,
    normalizePagination,
    type PaginatedMeta
} from '@infrastructure/persistence/search';
import { announceInTransaction } from '@kernel/outbox';
import { ERROR_CODES } from '@api/error-codes';
import { privacyFrontendLink, userService } from '@modules/users';
import { withClearedAccount } from '@modules/users/friends/orders';
import type {
    AccountView,
    CallerContext,
    HeldAccount,
    PurchaseHoldReason,
    PurchaseHoldStanding
} from '@types';
import {
    activeHoldOf,
    countingSinceOf,
    hasPurchaseHoldToClear,
    type ActivePurchaseHold
} from '../domain';
import { ordersAuditActions } from '../audit';
import { contactFrontendLink } from '../config';
import { purchaseHoldPlacedEmail } from '../emails';
import { PURCHASE_HOLD_REVIEW_CLEARED, PURCHASE_HOLD_REVIEW_FLAGGED } from '../events';
import type { ClientSession } from 'mongoose';
import { presentHeldAccount, presentPurchaseHold, presentPurchaseHoldStanding } from '../presenter';
import { purchaseHoldRepository, type PurchaseHoldFilters } from '../repository';

/**
 * What a checkout asks of an account before it holds any stock: the hold in force, if any.
 *
 * @param userId - the buyer
 * @param now - the instant to judge against
 */
export const purchaseHoldOf = (
    userId: string,
    now = new Date()
): Promise<ActivePurchaseHold | undefined> =>
    purchaseHoldRepository.findByUserId(userId).then((record) => activeHoldOf(record, now));

/**
 * Where the cancellation count starts from.
 *
 * @param userId - the buyer
 * @returns the mark, or `undefined` when nothing has ever reset the count
 */
export const purchaseHoldCountingSince = (userId: string): Promise<Date | undefined> =>
    purchaseHoldRepository.findByUserId(userId).then((record) => countingSinceOf(record));

/** The rule behind an automatic hold, as the buyer's mail states it. */
export interface PurchaseHoldBasis {
    cancelCount: number;
    windowDays: number;
}

/** The part of an account a hold's mail and row need. */
interface HeldUser {
    id: string;
    email: string;
    username: string;
    locale?: string | undefined;
}

/** What a placed hold stores and says, in the shape the mail and the answer both read. */
interface PlacedHold {
    until: Date;
    reason: PurchaseHoldReason;
    note?: string;
    setAt: Date;
}

/**
 * Tell the buyer a hold was placed, in their own language: until when, why, what still works, a
 * way to ask a person, and their right to object. A mail that cannot be queued is logged, never
 * raised: the hold is already in force and the cart shows it.
 *
 * @param user - the account, for its address and language
 * @param hold - the hold just stored
 * @param basis - the rule's numbers, for an automatic hold
 */
const notifyBuyer = (
    user: Pick<HeldUser, 'email' | 'locale'>,
    hold: PlacedHold,
    basis?: PurchaseHoldBasis
): void => {
    /**
     * Built inside the chain, so even a copy that throws is logged here and never reaches the
     * caller: by now the hold is stored.
     */
    void Promise.resolve()
        .then(() => {
            // A stored locale wins; an account that never had one is written to in the deployment's.
            const locale = user.locale ?? getDefaultLocale();
            const mail = purchaseHoldPlacedEmail(locale, {
                until: hold.until,
                reason: hold.reason,
                ...basis,
                ...(hold.note === undefined ? {} : { note: hold.note }),
                contactUrl: contactFrontendLink(locale),
                privacyUrl: privacyFrontendLink(locale)
            });
            return enqueueEmail(
                { to: user.email, subject: mail.subject },
                mail.template,
                mail.data
            );
        })
        .catch((error: unknown) =>
            logger.error({ message: 'purchase hold buyer notification email failed', error })
        );
};

/**
 * One page of the staff list: accounts with a hold or a review flag, each with its identity.
 *
 * @param query - the page, the page size and the two filters
 * @returns the rows and the paging meta
 */
export const listPurchaseHolds = (
    query: PurchaseHoldFilters & { page?: number; pageSize?: number }
): Promise<{ items: HeldAccount[]; meta: PaginatedMeta }> => {
    const pagination = normalizePagination(query);
    const now = new Date();
    return purchaseHoldRepository.findPage(query, now, pagination).then(({ rows, totalItems }) =>
        // One lookup per row: a page is staff-sized (the list is the exception, not the buyers).
        Promise.all(rows.map((row) => userService.getById(String(row.userId)))).then((users) => ({
            items: rows.flatMap((row, index) => {
                const user = users[index];
                // A row whose account is gone is an erasure still in flight: nothing to show.
                return user ? [presentHeldAccount(user, row, now)] : [];
            }),
            meta: buildPaginatedMeta(pagination, totalItems)
        }))
    );
};

/**
 * Put a manual hold on an account, replacing any hold it has. The note is written for the buyer to
 * read (GDPR Art. 22(3): the reason, and a way to contest it).
 *
 * @param id - the account
 * @param input - the end date (must be in the future) and an optional note for the buyer
 * @param context - the staff caller: audited, and judged against the account like any ban
 * @returns the held account; 404 when there is none, 403 `ROLE_MANAGEMENT_REQUIRED` for a staff
 *   account the caller may not manage, 422 on a past date, 409 `ORDER_PURCHASE_HOLD_ALREADY_SET`
 *   when the same staff hold is already in force
 */
export const setPurchaseHold = (
    id: string,
    input: { until: Date; note?: string },
    context: CallerContext
): Promise<ResponseSuccess<HeldAccount> | ResponseReject> =>
    withClearedAccount(id, context, (user) => {
        const now = new Date();
        if (input.until.getTime() <= now.getTime())
            return Promise.resolve(
                generateReject(422, [fieldError('until', t('orders.purchase-hold-until-past'))])
            );

        const note = input.note?.trim() || undefined;
        return purchaseHoldRepository
            .findByUserId(user.id)
            .then(
                (
                    existing
                ): ResponseReject | Promise<ResponseSuccess<HeldAccount> | ResponseReject> => {
                    // The same staff hold already in force: a repeat, refused before it mails or audits.
                    const inForce = activeHoldOf(existing, now);
                    if (
                        inForce?.reason === 'staff' &&
                        inForce.until.getTime() === input.until.getTime() &&
                        inForce.note === note
                    )
                        return generateReject(409, [
                            {
                                code: ERROR_CODES.ORDER_PURCHASE_HOLD_ALREADY_SET,
                                message: t('orders.purchase-hold-already-set')
                            }
                        ]);

                    const hold: PlacedHold = {
                        until: input.until,
                        reason: 'staff',
                        ...(note ? { note } : {}),
                        setAt: now
                    };
                    /**
                     * Placing a hold is acting on a flagged account, so the flag has done its job: the write
                     * clears it and answers the row as it was, which says whether a review task is to close.
                     */
                    return announceInTransaction(
                        (session) =>
                            purchaseHoldRepository.placeStaffHold(
                                user.id,
                                {
                                    ...hold,
                                    ...(context.caller.id ? { setBy: context.caller.id } : {})
                                },
                                session
                            ),
                        (before) =>
                            before.flaggedAt === undefined
                                ? []
                                : {
                                      name: PURCHASE_HOLD_REVIEW_CLEARED,
                                      payload: { userId: user.id },
                                      aggregateId: user.id
                                  }
                    ).then(() => {
                        notifyBuyer(user, hold);
                        recordAudit(context, {
                            action: ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_SET,
                            outcome: 'success',
                            targetType: 'user',
                            targetId: user.id,
                            metadata: { until: input.until.toISOString() }
                        });
                        return generateSuccess(presentHeldAccount(user, hold, now), 200);
                    });
                }
            );
    });

/**
 * End a hold now, clear the review flag and restart the count of cancellations from this moment: a
 * staff review is exactly this call. Refused with 409 `ORDER_PURCHASE_HOLD_NOT_SET` when there is
 * neither a hold (in force, or already ended and not yet reaped) nor a flag to clear. The audit
 * row's `inForce` metadata tells "lifted" from "reviewed, no hold in force".
 *
 * @param id - the account
 * @param context - the staff caller
 * @returns the account, with no hold; 404 when there is none, 403 `ROLE_MANAGEMENT_REQUIRED` for a
 *   staff account the caller may not manage, 409 when there is nothing to lift
 */
export const liftPurchaseHold = (
    id: string,
    context: CallerContext
): Promise<ResponseSuccess<HeldAccount> | ResponseReject> =>
    withClearedAccount(id, context, (user) => {
        const now = new Date();
        return announceInTransaction(
            (session) => purchaseHoldRepository.lift(user.id, now, session),
            (before) =>
                before.flaggedAt === undefined
                    ? []
                    : {
                          name: PURCHASE_HOLD_REVIEW_CLEARED,
                          payload: { userId: user.id },
                          aggregateId: user.id
                      }
        ).then((before) => {
            // Nothing matched: no hold, no flag. Returned, like every refusal here.
            if (!before || !hasPurchaseHoldToClear(before))
                return generateReject(409, [
                    {
                        code: ERROR_CODES.ORDER_PURCHASE_HOLD_NOT_SET,
                        message: t('orders.purchase-hold-not-set')
                    }
                ]);

            recordAudit(context, {
                action: ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_LIFTED,
                outcome: 'success',
                targetType: 'user',
                targetId: user.id,
                metadata: { inForce: activeHoldOf(before, now) !== undefined }
            });
            return generateSuccess(presentHeldAccount(user, undefined, now), 200);
        });
    });

/**
 * The nightly sweep: reduce every expired hold to the mark that restarts the count, dropping its
 * note and the staff id. Safe to repeat. A hold in force is never touched.
 *
 * @param now - a hold ending at or before this instant is expired
 * @returns how many rows were reduced
 */
export const reapExpiredPurchaseHolds = (now = new Date()): Promise<number> =>
    purchaseHoldRepository.reduceExpired(now);

/**
 * Take the automatic hold after repeated cancellations. Atomic: when two cancellations race to the
 * limit only one call returns `true`, so only one buyer mail and one audit row follow.
 *
 * @param id - the account
 * @param until - when the counted cancellations fall back under the limit
 * @param context - the system caller, for the audit row
 * @param basis - the rule's numbers, for the buyer's mail
 * @returns whether this call took the hold
 */
export const takeAutomaticPurchaseHold = (
    id: string,
    until: Date,
    context: CallerContext,
    basis: PurchaseHoldBasis
): Promise<boolean> => {
    const now = new Date();
    const hold: PlacedHold = { until, reason: 'repeated_cancellations', setAt: now };
    return purchaseHoldRepository.claimHold(id, hold, now).then((taken) => {
        if (!taken) return false;

        recordAudit(context, {
            action: ordersAuditActions.SYSTEM_ORDER_PURCHASE_HOLD_SET,
            outcome: 'success',
            targetType: 'user',
            targetId: id,
            metadata: { until: until.toISOString() }
        });
        /**
         * Only the winner of a race reaches here, so the buyer is mailed once. A failed read of
         * the account costs the mail, never the hold.
         */
        return userService
            .getById(id)
            .then((user) => {
                if (user) notifyBuyer(user, hold, basis);
            })
            .catch((error: unknown) =>
                logger.error({ message: 'purchase hold buyer notification failed', error })
            )
            .then(() => true);
    });
};

/**
 * Flag an account for staff review without pausing it: the answer to cancellations that must not
 * trigger a hold (paid ones are statutory withdrawals, a right the shop does not punish). Atomic:
 * when two cancellations race to the limit only one call returns `true`, so only one review task
 * and one audit row follow; an account already flagged returns `false` and is left as it is.
 *
 * @param id - the account
 * @param context - the system caller, for the audit row
 * @returns whether this call set the flag
 */
export const flagPurchaseHoldReview = (id: string, context: CallerContext): Promise<boolean> =>
    announceInTransaction(
        (session) =>
            purchaseHoldRepository
                .claimReview(id, new Date(), session)
                .then((flagged) => (flagged ? { id } : null)),
        ({ id: flaggedId }) => ({
            name: PURCHASE_HOLD_REVIEW_FLAGGED,
            payload: { userId: flaggedId },
            aggregateId: flaggedId
        })
    ).then((written) => {
        const flagged = written !== null;
        if (flagged)
            recordAudit(context, {
                action: ordersAuditActions.SYSTEM_ORDER_PURCHASE_HOLD_FLAGGED,
                outcome: 'success',
                targetType: 'user',
                targetId: id
            });
        return flagged;
    });

/**
 * What `GET /account` and the sign-in answers add for this module: the hold in force, if any (the
 * `AccountViewPurchaseHold` members of `openapi.root.yaml`).
 *
 * @param userId - the account the answer is about
 */
export const heldAccountView = (
    userId: string
): Promise<Partial<Pick<AccountView, 'purchaseHold'>>> =>
    purchaseHoldRepository.findByUserId(userId).then((record) => {
        const purchaseHold = presentPurchaseHold(record, new Date());
        return purchaseHold ? { purchaseHold } : {};
    });

/**
 * The account's `purchaseHold` section of its data export: the hold in force and the review flag.
 * Who placed a hold is not in it; the audit row names them.
 *
 * @param userId - the account the export is about
 * @returns an empty standing when the shop holds nothing: the export's sections are all required
 */
export const collectPurchaseHold = (userId: string): Promise<PurchaseHoldStanding> =>
    purchaseHoldRepository
        .findByUserId(userId)
        // A row holding only the count's restart mark says nothing the person can read.
        .then((record) => presentPurchaseHoldStanding(record ?? {}, new Date()));

/**
 * The erasure of an account: its own row goes (the pause, the flag, the count's mark), and a hold
 * it placed on someone else keeps its force but loses the name.
 *
 * @param userId - the erased account
 * @param session - joins both writes to the hard-delete transaction
 */
export const erasePurchaseHold = (userId: string, session: ClientSession): Promise<void> =>
    purchaseHoldRepository
        .deleteByUserId(userId, session)
        .then(() => purchaseHoldRepository.forgetSetter(userId, session));
