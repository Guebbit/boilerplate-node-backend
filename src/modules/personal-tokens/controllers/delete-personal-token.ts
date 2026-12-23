/**
 * @module
 * Controllers for `DELETE /account/personal-tokens/:id` (the caller's own) and
 * `DELETE /personal-tokens/:id` (any person's, for staff). Hand-written, as `api-keys`' revoke: a
 * revoke is a state change with no hard-delete counterpart.
 */

import type { Request, Response } from 'express';
import { noContentResponse } from '@infrastructure/http/response';
import { tenantCallerContextOf } from '@infrastructure/http/request';
import { requireId } from '@infrastructure/http/ids';
import { catchAs, refused } from '@infrastructure/http/controller';
import { personalTokensService } from '../services';

/**
 * DELETE /account/personal-tokens/:id
 * Revoke one of the caller's own tokens. Idempotent: an already-revoked token still answers 204.
 */
export const revokePersonalToken = (request: Request<{ id: string }>, response: Response) => {
    const id = requireId(request, response, { notFound: 'generic.error-item-gone' });
    if (!id) return;

    return personalTokensService
        .revokeOwn(id, tenantCallerContextOf(request))
        .then((result) => {
            if (refused(response, result)) return;
            noContentResponse(response);
        })
        .catch(catchAs(response, 'revokePersonalToken'));
};

/**
 * DELETE /personal-tokens/:id
 * Revoke any person's token. Idempotent; the owner is mailed who did it.
 */
export const revokePersonalTokenAsStaff = (
    request: Request<{ id: string }>,
    response: Response
) => {
    const id = requireId(request, response, { notFound: 'generic.error-item-gone' });
    if (!id) return;

    return personalTokensService
        .revokeAny(id, tenantCallerContextOf(request))
        .then((result) => {
            if (refused(response, result)) return;
            noContentResponse(response);
        })
        .catch(catchAs(response, 'revokePersonalTokenAsStaff'));
};
