/**
 * @module
 * Controller for `POST /account/personal-tokens`.
 */

import type { Request, Response } from 'express';
import { CreatePersonalTokenBody } from '@api/schemas.zod';
import type { CreatePersonalTokenRequest, PersonalTokenCreated } from '@types';
import { createdResponse } from '@infrastructure/http/response';
import { tenantCallerContextOf } from '@infrastructure/http/request';
import { catchAs, parseBody, refused } from '@infrastructure/http/controller';
import { personalTokensService } from '../services';

/**
 * POST /account/personal-tokens
 * Create a token. `permissions` must be rules the caller holds and a token can hold: the service
 * answers 422 naming the refused ones when it isn't. `isAuth` ran before this, so the auth context
 * (and the session's `auth_time` the service re-checks) is there.
 */
export const createPersonalToken = (
    request: Request<unknown, unknown, CreatePersonalTokenRequest>,
    response: Response
) => {
    const body = parseBody(CreatePersonalTokenBody, request.body, response);
    if (!body) return;

    return personalTokensService
        .create(body, tenantCallerContextOf(request), request.authContext!.authTime)
        .then((result) => {
            if (refused(response, result)) return;
            return createdResponse<PersonalTokenCreated>(
                response,
                result.data,
                `/account/personal-tokens/${result.data.id}`
            );
        })
        .catch(catchAs(response, 'createPersonalToken'));
};
