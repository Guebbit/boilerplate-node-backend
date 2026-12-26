/**
 * @module
 * Controller for `GET /account/personal-tokens/options` — what a new token may hold.
 */

import type { Request, Response } from 'express';
import { successResponse } from '@infrastructure/http/response';
import { tenantCallerContextOf } from '@infrastructure/http/request';
import type { PersonalTokenOptions } from '@types';
import { personalTokensService } from '../services';

/**
 * GET /account/personal-tokens/options
 * The permissions a creation accepts from this caller now, and the latest expiry date.
 */
export const getPersonalTokenOptions = (request: Request, response: Response) =>
    successResponse<PersonalTokenOptions>(
        response,
        personalTokensService.creationOptions(tenantCallerContextOf(request))
    );
