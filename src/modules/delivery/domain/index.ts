/**
 * @module
 * Delivery domain — the rules, importable without the module's HTTP surface.
 *
 * @see docs/understand/domain-layer.md#the-rule-enforced-by-lint
 */

export { shipmentLifecycle, SHIPMENT_EVENTS } from './lifecycle';
export type { ShipmentEvent } from './lifecycle';

export { holdNoticeOf, holdNeedsBuyerNotice } from './hold-notice';

export {
    SHIPPING_METHODS,
    findShippingMethod,
    priceShipping,
    quoteMethod,
    methodFitsWeight,
    cheapestStandardShipping
} from './rates';
export type { StaticShippingMethod } from './rates';

export {
    groupOrderLines,
    remainingOf,
    remainingOfLine,
    remainderLines,
    statusOfLines,
    checkShipLines,
    withShipped,
    withRemainderCanceled,
    summarize,
    isShippable,
    isFulfillable,
    isHoldable,
    isReleasable
} from './fulfillment';
export type {
    FulfillmentLine,
    FulfillmentOrderDraft,
    FulfillmentReport,
    GroupableLine,
    ProductQuantity,
    WaitCause,
    ShipLinesVerdict,
    SummaryInputs,
    ActionCandidate
} from './fulfillment';

export { losable, withLoss, withRestoration, planRestoration, owedDateOf } from './lost';
export type {
    LosableShipment,
    LostShipmentFacts,
    OwedDate,
    Restoration,
    RestorableFulfillmentOrder
} from './lost';

export { planReopening, shareOwed } from './reship';
export type { ReopenableFulfillmentOrder, Reopening } from './reship';

export { isAwaitingTracking } from './tracking';
export type { TrackingFacts } from './tracking';

export {
    judgeSlip,
    judgeMove,
    expectedDateOf,
    expectedDateOfWaiting,
    needsDueNotice,
    DUE_NOTICE_LEAD_MS,
    slippedDays,
    promisedAfterNotice,
    boardStateOf,
    isLate
} from './preorder';
export type { BoardFacts, MoveFacts, SlipFacts, SlipVerdict, SweepFacts } from './preorder';
