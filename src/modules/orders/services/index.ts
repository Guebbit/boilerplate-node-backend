/**
 * @module
 * Order service — all business logic for the Order entity, and the one place a controller may call
 * into. One file per flow, not one big file.
 *
 * Write door:  `place.ts` is the one function that writes a new order.
 * Visibility:  `scope.ts` decides who may see what; every read goes through it.
 */

import {
    search,
    getById,
    getForCaller,
    billingAddressOf,
    shippingAddressOf,
    openUnpaidOrderIds,
    findManyByIds,
    ownOrderIds,
    ownLiveOrderIds,
    findOwnOrders,
    orderBriefsByIds
} from './read';
import { ordersDigest, shippingMethodsOf } from './digest';
import { create, recordCreated, updateById } from './crud';
import { removeById, restoreById } from './remove';
import { placeOrder } from './place';
import { mailOrderPlaced, mailBuyer, mailBuyerOfOrder } from './notify';
import { mailOrderCanceled } from './cancel-mail';
import { considerPurchaseHold } from './purchase-hold';
import {
    collectPurchaseHold,
    erasePurchaseHold,
    heldAccountView,
    listPurchaseHolds,
    liftPurchaseHold,
    purchaseHoldOf,
    reapExpiredPurchaseHolds,
    setPurchaseHold
} from './purchase-hold-records';
import { detachUserId, eraseUserOrders, startOrderPiiClock, anonymizeDueOrders } from './retention';
import { callerScope, cancelScope, actorOf, ownerScope, ownLiveScope } from './scope';
import { withActions, withListActions } from './actions';
import { freezeOrderLines } from './snapshot';
import { reencryptOrders } from './reencrypt';
import {
    cancelOnRequestById,
    withdrawById,
    withdrawWithin,
    expireReservationById,
    cancelForPaymentMismatchById
} from './cancel';
import {
    markProcessing,
    settleFulfillment,
    reopenForFulfillment,
    markPaymentStatus,
    markReturnStatus,
    markMoneyReceived
} from './status';
import { extendGuarantee } from './guarantee';
import {
    readOrder,
    recordFulfillmentProgress,
    shipStock,
    topUpStock,
    releaseStock,
    releaseTopUp,
    extendHold,
    isPayableNow,
    refreshShelf
} from './fulfillment';
import { overrideStatus } from './override';
import { correctShippingAddress } from './address';
import { correctBillingAddress } from './billing';
import { openOrderExport } from './export';
import {
    appendTimeline,
    addNote,
    deleteNote,
    readTimeline,
    collectTimelineOf,
    clearTimelineActor,
    scrubTimelineText
} from './timeline';
import {
    paidBuckets,
    productTotals,
    categoryTotals,
    productSeries,
    customerCounts,
    cancellationCohort,
    pipeline
} from './stats';

export type { OrderBrief } from './read';
export type {
    PlaceOrderInput,
    PlaceOrderLine,
    PlaceOrderOutcome,
    PlaceOrderShipping
} from './place';
export type { CancelCause } from './cancel';
/** The audit flag of a money step on the caller's own order, read by the money modules. */
export { ownOrderFlag } from './own-order';
export type { OrderExport } from './export';
export type {
    PaidBucket,
    ProductTotal,
    CategoryTotal,
    ProductSeriesRead,
    AwaitingTransfers,
    PipelineRead
} from './stats';
/**
 * Config getters, re-exported here (not directly from `../index.ts`) because a module's public
 * barrel may only publish services/domain/events/emails/model — see `local/barrel-allowed-sources`.
 */
export { orderFrontendLink, orderPagePath, withdrawalPeriodDays } from '../config';

/** The service's public surface — every controller and cross-module caller goes through this. */
export const orderService = {
    ordersDigest,
    shippingMethodsOf,
    search,
    getById,
    getForCaller,
    callerScope,
    cancelScope,
    actorOf,
    ownerScope,
    ownLiveScope,
    billingAddressOf,
    shippingAddressOf,
    ownOrderIds,
    ownLiveOrderIds,
    findOwnOrders,
    orderBriefsByIds,
    freezeOrderLines,
    reencryptOrders,
    create,
    placeOrder,
    mailOrderPlaced,
    mailOrderCanceled,
    considerPurchaseHold,
    purchaseHoldOf,
    listPurchaseHolds,
    setPurchaseHold,
    liftPurchaseHold,
    heldAccountView,
    collectPurchaseHold,
    erasePurchaseHold,
    reapExpiredPurchaseHolds,
    mailBuyer,
    mailBuyerOfOrder,
    openUnpaidOrderIds,
    findManyByIds,
    paidBuckets,
    productTotals,
    categoryTotals,
    productSeries,
    customerCounts,
    cancellationCohort,
    pipeline,
    recordCreated,
    updateById,
    removeById,
    restoreById,
    markProcessing,
    settleFulfillment,
    reopenForFulfillment,
    extendGuarantee,
    markPaymentStatus,
    markReturnStatus,
    markMoneyReceived,
    readOrder,
    recordFulfillmentProgress,
    shipStock,
    topUpStock,
    releaseStock,
    releaseTopUp,
    extendHold,
    isPayableNow,
    refreshShelf,
    overrideStatus,
    correctShippingAddress,
    correctBillingAddress,
    openOrderExport,
    appendTimeline,
    addNote,
    deleteNote,
    readTimeline,
    collectTimelineOf,
    clearTimelineActor,
    scrubTimelineText,
    detachUserId,
    eraseUserOrders,
    startOrderPiiClock,
    anonymizeDueOrders,
    cancelOnRequestById,
    withdrawById,
    withdrawWithin,
    expireReservationById,
    cancelForPaymentMismatchById,
    withActions,
    withListActions
};
