/**
 * @module
 * Controller for `GET /webhooks/subscriptions/:id/secrets/:secretId`.
 */

import type { Request, Response } from 'express';
import { successResponse } from '@infrastructure/http/response';
import { tenantCallerContextOf } from '@infrastructure/http/request';
import { requireId } from '@infrastructure/http/ids';
import { catchAs, refused } from '@infrastructure/http/controller';
import { readSecret } from '../services/subscriptions';

/**
 * GET /webhooks/subscriptions/:id/secrets/:secretId
 * Answers one living signing secret in plaintext. The route asks for the permission and a fresh
 * sign-in with a code; the service refuses an ended or unknown id (404) and a filter the caller
 * may not read (403). A ring entry's id is a UUID, so only the subscription's id is checked here.
 */
export const getWebhookSubscriptionSecret = (
    request: Request<{ id: string; secretId: string }>,
    response: Response
) => {
    const id = requireId(request, response, { notFound: 'generic.error-item-gone' });
    if (!id) return;

    const context = tenantCallerContextOf(request);
    return readSecret(id, request.params.secretId, context)
        .then((result) => {
            if (refused(response, result)) return;
            successResponse(response, result.data);
        })
        .catch(catchAs(response, 'getWebhookSubscriptionSecret'));
};
