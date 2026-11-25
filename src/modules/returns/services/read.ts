/**
 * @module
 * Reading returns. Who sees what: staff holding `read:Return` see every return; anyone else
 * sees the returns on THEIR OWN orders — ownership is the order's, because a return is keyed by
 * `orderId` and never by `userId`, so it has no owner of its own to filter on.
 */

import { t } from '@infrastructure/i18n';
import {
    generateReject,
    generateSuccess,
    type ResponseReject,
    type ResponseSuccess
} from '@infrastructure/http/response';
import { callerForSubject } from '@kernel/permissions';
import { holds } from '@kernel/ability';
import { orderService } from '@modules/orders';
import type { AuthContext, Return, ReturnActions, ReturnListItem } from '@types';
import type { PaginatedMeta } from '@infrastructure/persistence/search';
import { returnRepository } from '../repository';
import type { ReturnDocument } from '../model';
import { presentReturn, presentReturnListItem } from '../presenter';
import { ownOrder } from './ownership';
import {
    proofOpenedRefund,
    returnLifecycle,
    type ReturnReason,
    type ReturnStatus
} from '../domain';

/** The filters `GET /returns` accepts. */
export interface ReturnFilters {
    page?: string | number;
    pageSize?: string | number;
    orderId?: string;
    status?: string;
    reason?: string;
    /** `true` keeps the returns with a proof of sending, `false` the ones without. */
    proofOfSending?: boolean;
    sort?: string[];
}

/** What the actions read off a return: where it is in its lifecycle, and whether a proof is on it. */
interface StatusOnly {
    status: ReturnStatus;
    reason: ReturnReason;
    proofOfSendingAt?: Date | string | undefined;
    /** Staff opened a faulty item's refund with the proof: read by `proofOpenedRefund`. */
    refundOnProof?: boolean | undefined;
}

/** Whether this caller works the returns queue — the wide read. */
const isStaff = (authContext: AuthContext): boolean =>
    holds(callerForSubject(authContext, 'Return'), 'read', 'Return');

/**
 * What this caller may do to a return, decided here so no client re-implements the lifecycle. Each
 * flag needs the key that names the act and a status the act can run from; a customer holds none
 * of the keys, so a buyer is offered nothing here (their own door is `GET /returns/options`).
 * The caller's standing is resolved once, so a page of rows costs one ability, not one per row.
 * @returns a pure function from a return's status to its actions
 */
const actionsForCaller = (authContext: AuthContext): ((returned: StatusOnly) => ReturnActions) => {
    const caller = callerForSubject(authContext, 'Return');
    const mayDecide = holds(caller, 'update', 'Return');
    const mayReceive = holds(caller, 'receive', 'Return');

    return (returned) => {
        const { status } = returned;

        return {
            approve: mayDecide && returnLifecycle.allows('approve', status),
            decline: mayDecide && returnLifecycle.allows('decline', status),
            receive: mayReceive && returnLifecycle.allows('receive', status),
            /** The proof is recorded once, on a return still waiting for its goods. */
            recordProof:
                mayReceive &&
                returnLifecycle.allows('receive', status) &&
                returned.proofOfSendingAt === undefined,
            close: mayReceive && returnLifecycle.allows('close', status),
            /** The same refusal the cancel door makes: a refund the proof opened is owed. */
            cancel:
                mayDecide &&
                returnLifecycle.allows('cancel', status) &&
                !proofOpenedRefund(returned)
        };
    };
};

/**
 * A return as the wire carries it, with the caller's `actions`.
 * @param returned - the return
 * @param authContext - the caller
 */
export const withActions = (returned: ReturnDocument, authContext: AuthContext): Return => ({
    ...presentReturn(returned),
    actions: actionsForCaller(authContext)(returned)
});

/**
 * The returns this caller may see, filtered, as list items: the table's fields, not the record.
 * Staff filter freely; everyone else is held to their own orders — an `orderId` outside them answers an empty page, never someone else's rows.
 *
 * @param filters - page, and an optional order, status, reason and whether a proof of sending is on file
 * @param authContext - the caller
 */
export const listReturns = (
    filters: ReturnFilters,
    authContext: AuthContext
): Promise<{ items: ReturnListItem[]; meta: PaginatedMeta }> => {
    const { status, reason, proofOfSending, ...rest } = filters;
    const exact = {
        ...(status ? { status } : {}),
        ...(reason ? { reason } : {}),
        ...(proofOfSending === undefined ? {} : { proofOfSendingAt: { $exists: proofOfSending } })
    };
    const search = (scope: Record<string, unknown>) =>
        returnRepository.search(rest, { ...exact, ...scope });

    const withCallerActions = ({ items, meta }: Awaited<ReturnType<typeof search>>) => {
        const actionsFor = actionsForCaller(authContext);
        return {
            items: items.map((row) => presentReturnListItem(row, actionsFor(row))),
            meta
        };
    };

    if (isStaff(authContext)) return search({}).then(withCallerActions);

    return orderService
        .ownLiveOrderIds(authContext.id)
        .then((ids) => search({ orderId: { $in: ids } }))
        .then(withCallerActions);
};

/**
 * One return, if this caller may see it: staff always, anyone else only on their own order — a
 * return on someone else's order is a 404, the same as one that does not exist.
 *
 * @param authContext - the caller
 */
export const getReturn = (
    id: string,
    authContext: AuthContext
): Promise<ResponseSuccess<Return> | ResponseReject> =>
    returnRepository.findById(id).then((found) => {
        if (!found) return generateReject(404, [t('returns.not-found')]);

        // Visibility is decided first, so there is one answer for "not yours" and one `withActions`.
        const visible = isStaff(authContext)
            ? Promise.resolve(true)
            : ownOrder(String(found.orderId), authContext).then(Boolean);
        return visible.then((canSee) =>
            canSee
                ? generateSuccess(withActions(found, authContext))
                : generateReject(404, [t('returns.not-found')])
        );
    });
