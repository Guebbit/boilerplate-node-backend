/**
 * @module
 * Controller for `POST /purchase-holds/:userId/place` — staff pausing checkout for one account.
 *
 * @see docs/modules/orders.md#the-purchase-hold
 */

import type { Request, Response } from 'express';
import { PlacePurchaseHoldBody } from '@api/schemas.zod';
import { successResponse } from '@infrastructure/http/response';
import { requireId } from '@infrastructure/http/ids';
import { callerContextOf } from '@infrastructure/http/request';
import { catchAs, namedHandler, parseBody, refused } from '@infrastructure/http/controller';
import { orderService } from '../services';

/**
 * POST /purchase-holds/:userId/place — replace the account's hold with a manual one ending at
 * `until`. `orderService.setPurchaseHold` owns the 404, the 403 for a staff account and the audit row.
 */
export const postPlacePurchaseHold = namedHandler(
    'placePurchaseHold',
    (request: Request, response: Response) => {
        const userId = requireId(request, response, {
            name: 'userId',
            notFound: 'users.not-found'
        });
        if (!userId) return Promise.resolve();

        const body = parseBody(PlacePurchaseHoldBody, request.body, response);
        if (!body) return Promise.resolve();

        return orderService
            .setPurchaseHold(
                userId,
                { until: new Date(body.until), note: body.note },
                callerContextOf(request)
            )
            .then((result) => {
                if (refused(response, result)) return;

                successResponse(response, result.data, 200);
            })
            .catch(catchAs(response, 'placePurchaseHold'));
    }
);
