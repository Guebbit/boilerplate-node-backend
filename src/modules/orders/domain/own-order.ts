/**
 * @module
 * The audit flag a money step carries when the caller is the order's own buyer. Pure: it asks who
 * the caller is, nothing else.
 *
 * @see docs/modules/orders.md#the-own-order-audit-flag
 */

import type { CallerContext } from '@types';

/**
 * The audit metadata a money step carries when the caller is the order's own buyer: the step is
 * allowed (a customer who is staff is trusted with their own order), and the record says so, so a
 * review sees self-dealing at a glance. Filter with `GET /audit?flag=ownOrder`. No context, the
 * system actor and an order nobody owns are never the buyer.
 *
 * @param context - the caller, or `undefined` for a path with no request behind it
 * @param ownerId - who the order belongs to
 * @returns `{ ownOrder: true }` for the buyer's own order, otherwise nothing
 */
export const ownOrderFlag = (
    context: CallerContext | undefined,
    ownerId: string | null | undefined
): { ownOrder?: true } =>
    context !== undefined &&
    !context.caller.system &&
    Boolean(ownerId) &&
    context.caller.id === ownerId
        ? { ownOrder: true }
        : {};
