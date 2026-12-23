/**
 * @module
 * Controller for `GET /account/personal-tokens/:id`.
 */

import type { Request, Response } from 'express';
import { successResponse } from '@infrastructure/http/response';
import { tenantCallerContextOf } from '@infrastructure/http/request';
import { requireId } from '@infrastructure/http/ids';
import { catchAs, refused } from '@infrastructure/http/controller';
import type { PersonalToken } from '@types';
import { personalTokensService } from '../services';

/**
 * GET /account/personal-tokens/:id
 * One of the caller's own tokens, never its secret. A malformed id, an unknown one, another
 * person's and another tenant's all answer 404.
 */
export const getPersonalToken = (request: Request<{ id: string }>, response: Response) => {
    const id = requireId(request, response, { notFound: 'generic.error-item-gone' });
    if (!id) return Promise.resolve();

    return personalTokensService
        .getOwn(id, tenantCallerContextOf(request))
        .then((result) => {
            if (refused(response, result)) return;
            successResponse<PersonalToken>(response, result.data, 200);
        })
        .catch(catchAs(response, 'getPersonalToken'));
};
