/**
 * @module
 * The `/purchase-holds` router: the staff list of held accounts, and the two doors that pause a
 * buyer's checkout or end the pause. Its own router because it is its own resource, mounted at its
 * own path beside `./routes`.
 *
 * @see docs/modules/orders.md#the-purchase-hold
 */

import { Router } from 'express';
import { getAuth, isAuthOrCredential, requirePermission } from '@kernel/middlewares/authorizations';
import { privateNoCache } from '@infrastructure/http/middlewares/cache';
import { getPurchaseHolds } from './controllers/get-purchase-holds';
import { postLiftPurchaseHold } from './controllers/post-lift-purchase-hold';
import { postPlacePurchaseHold } from './controllers/post-place-purchase-hold';

/** Express router for the purchase holds (staff only). */
export const router = Router();

/**
 * `isAuthOrCredential`, not `isAuth`: an `sk_...` api key may reach this module. No controller reads
 * `authContext`.
 */
router.use(getAuth, isAuthOrCredential);

/** GET /purchase-holds — the accounts the shop paused or flagged. `privateNoCache`: staff-only rows. */
router.get('/', requirePermission('read', 'PurchaseHold'), privateNoCache, getPurchaseHolds);

/**
 * POST /purchase-holds/:userId/place and /lift — pause checkout for one account, or end the pause.
 * Both are a staff act on a buyer's standing and neither touches their login. A repeat finds the
 * state reached and answers 409.
 */
router.post('/:userId/place', requirePermission('update', 'PurchaseHold'), postPlacePurchaseHold);
router.post('/:userId/lift', requirePermission('update', 'PurchaseHold'), postLiftPurchaseHold);
