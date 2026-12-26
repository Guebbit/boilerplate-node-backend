/**
 * @module
 * The two routers of `personal-tokens`. Every route mounts `getAuth, isAuth, noStore` and its own
 * `requirePermission`: a token never manages tokens, so `isAuth` (a session) and not
 * `isAuthOrOwnerToken`, and none of the rules but `create` can be held by a token anyway.
 *
 * - `accountRouter`, at `/account`: the caller's own list, read, what a creation accepts, create
 *   and revoke. Beside `account`'s own router, as `audit-logs`' is.
 * - `staffRouter`, at `/personal-tokens`: every person's list and a revoke of any.
 *
 * @see docs/modules/personal-tokens.md#routes
 */

import { Router } from 'express';
import { getAuth, isAuth, requirePermission } from '@kernel/middlewares/authorizations';
import { noStore } from '@infrastructure/http/middlewares/cache';
import { listPersonalTokens, listAllPersonalTokens } from './controllers/get-personal-tokens';
import { getPersonalToken } from './controllers/get-personal-token';
import { getPersonalTokenOptions } from './controllers/get-personal-token-options';
import { createPersonalToken } from './controllers/post-personal-token';
import {
    revokePersonalToken,
    revokePersonalTokenAsStaff
} from './controllers/delete-personal-token';

/** Express router for the caller's own tokens, mounted at `/account`. */
export const accountRouter = Router();

accountRouter.get(
    '/personal-tokens',
    getAuth,
    isAuth,
    noStore,
    requirePermission('read', 'PersonalToken'),
    listPersonalTokens
);
// Before `/:id`, or `options` is read as an id. Not `create`: that asks a fresh login.
accountRouter.get(
    '/personal-tokens/options',
    getAuth,
    isAuth,
    noStore,
    requirePermission('read', 'PersonalToken'),
    getPersonalTokenOptions
);
accountRouter.get(
    '/personal-tokens/:id',
    getAuth,
    isAuth,
    noStore,
    requirePermission('read', 'PersonalToken'),
    getPersonalToken
);
accountRouter.post(
    '/personal-tokens',
    getAuth,
    isAuth,
    noStore,
    requirePermission('create', 'PersonalToken'),
    createPersonalToken
);
accountRouter.delete(
    '/personal-tokens/:id',
    getAuth,
    isAuth,
    noStore,
    requirePermission('delete', 'PersonalToken'),
    revokePersonalToken
);

/** Express router for the staff door, mounted at `/personal-tokens`. */
export const staffRouter = Router();

staffRouter.use(getAuth, isAuth, noStore);

// GET /personal-tokens — every person's tokens, with the owner.
staffRouter.get('/', requirePermission('readAll', 'PersonalToken'), listAllPersonalTokens);

// DELETE /personal-tokens/:id — revoke any person's token.
staffRouter.delete(
    '/:id',
    requirePermission('deleteAll', 'PersonalToken'),
    revokePersonalTokenAsStaff
);
