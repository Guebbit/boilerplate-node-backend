/**
 * @module
 * The `/account` router of `audit-logs`: the person's own list of who opened their data. Mounted
 * beside `account`'s own router, as `addresses` does; `account` has no `/consultations`.
 *
 * @see docs/modules/audit-logs.md#the-person-can-see-who-looked
 */

import { Router } from 'express';
import { getAuth, isAuthOrOwnerToken, requirePermission } from '@kernel/middlewares/authorizations';
import { noStore } from '@infrastructure/http/middlewares/cache';
import { getAccountConsultations } from './controllers/get-account-consultations';

/** Express router for the caller's own consultations. */
export const accountRouter = Router();

// Resolve the session for the route below; it then says whether it needs one (`isAuthOrOwnerToken`).
accountRouter.use(getAuth);

// Personal data about the caller: never cacheable, as account's own router.
accountRouter.use(noStore);

// GET /account/consultations — a session or a personal token holding `read:Account`; an API key gets 401
accountRouter.get(
    '/consultations',
    isAuthOrOwnerToken,
    requirePermission('read', 'Account'),
    getAccountConsultations
);
