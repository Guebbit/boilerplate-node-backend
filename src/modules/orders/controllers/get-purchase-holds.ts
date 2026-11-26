/**
 * @module
 * Controller for `GET /purchase-holds` — the accounts the shop paused or flagged, for staff.
 *
 * @see docs/modules/orders.md#the-purchase-hold
 */

import { z } from 'zod';
import { ListPurchaseHoldsQueryParams } from '@api/schemas.zod';
import { optionalBooleanSchema, pageSchema, pageSizeSchema } from '@infrastructure/http/schemas';
import { createSearchController } from '@infrastructure/surfaces/create-search-controller';
import { orderService } from '../services';

/**
 * The list's query, extending the generated strict schema so an unknown key is a 422: page and
 * page size, and the two `true`-only filters. There is no "not held" list, so `false` is a 422.
 * Absent stays absent: `normalizePagination` owns the defaults.
 */
const purchaseHoldsQuerySchema = ListPurchaseHoldsQueryParams.extend({
    page: pageSchema,
    pageSize: pageSizeSchema,
    held: optionalBooleanSchema.pipe(z.literal(true).optional()),
    review: optionalBooleanSchema.pipe(z.literal(true).optional())
});

/**
 * GET /purchase-holds — one page of held accounts, each with its hold and review flag. Staff only
 * (`read:PurchaseHold`); the service looks each account up for its name.
 */
export const getPurchaseHolds = createSearchController({
    entity: 'purchaseHolds',
    schema: purchaseHoldsQuerySchema,
    runSearch: (parsed) => orderService.listPurchaseHolds(parsed)
});
