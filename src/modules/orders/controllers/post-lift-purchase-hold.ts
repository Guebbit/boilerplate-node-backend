/**
 * @module
 * Controller for `POST /purchase-holds/:userId/lift` — ending the pause staff put on one account.
 *
 * @see docs/modules/orders.md#the-purchase-hold
 */

import type { Request, Response } from 'express';
import { successResponse } from '@infrastructure/http/response';
import { requireId } from '@infrastructure/http/ids';
import { callerContextOf } from '@infrastructure/http/request';
import { catchAs, namedHandler, refused } from '@infrastructure/http/controller';
import { orderService } from '../services';

/**
 * POST /purchase-holds/:userId/lift — end the hold now and restart the cancellation count.
 * `orderService.liftPurchaseHold` owns the 404, the 403 for a staff account and the audit row.
 */
export const postLiftPurchaseHold = namedHandler(
    'liftPurchaseHold',
    (request: Request, response: Response) => {
        const userId = requireId(request, response, {
            name: 'userId',
            notFound: 'users.not-found'
        });
        if (!userId) return Promise.resolve();

        return orderService
            .liftPurchaseHold(userId, callerContextOf(request))
            .then((result) => {
                if (refused(response, result)) return;

                successResponse(response, result.data, 200);
            })
            .catch(catchAs(response, 'liftPurchaseHold'));
    }
);
