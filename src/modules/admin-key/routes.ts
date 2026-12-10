/**
 * @module
 * `admin-key`: the route table. One signed-in read, so a client can ask "does the server accept
 * this key?" without touching another module's data.
 *
 * @see docs/modules/admin-key.md#routes
 */

import { Router } from 'express';
import { getAuth, isAuth } from '@kernel/middlewares/authorizations';
import { noContentResponse } from '@infrastructure/http/response';

/** Express router for the admin-key endpoint. */
export const router = Router();

/**
 * GET /admin-key: 204 for the key, 401 for anything else. `isAuth` does the refusing, so the
 * handler only answers once the bearer has been accepted.
 */
router.get('/', getAuth, isAuth, (_request, response) => noContentResponse(response));
