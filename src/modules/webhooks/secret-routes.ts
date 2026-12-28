/**
 * @module
 * The secret reading's router: `GET /webhooks/subscriptions/:id/secrets/:secretId`, the only call
 * that answers a stored signing secret.
 *
 * Why its own router: `isAuth`, not `isAuthOrCredential`. `read:WebhookSecret` is
 * `credential: false` (neither an API key nor a personal token reads a secret), and the router in
 * `./routes` lets both in. Mounted after it, so such a request reaches here and `isAuth` answers it
 * 401.
 *
 * @see docs/modules/webhooks.md#reading-a-secret-again
 */

import { Router } from 'express';
import {
    getAuth,
    isAuth,
    requireFreshAuth,
    requirePermission
} from '@kernel/middlewares/authorizations';
import { noStore } from '@infrastructure/http/middlewares/cache';
import { getWebhookSubscriptionSecret } from './controllers/get-subscription-secret';

/** Express router for the secret reading. */
export const router = Router();

/**
 * The guards sit on the route, not on the router: a key calling any other `/webhooks` path still
 * reaches the router above and its own answer, not a 401 from here. The fresh sign-in asks for a
 * code, which a rule's `stepUp` cannot say, so it is mounted by hand.
 */

// GET /webhooks/subscriptions/:id/secrets/:secretId — answer one living secret again.
router.get(
    '/subscriptions/:id/secrets/:secretId',
    getAuth,
    isAuth,
    noStore,
    requirePermission('read', 'WebhookSecret'),
    requireFreshAuth('critical', { methods: ['otp'] }),
    getWebhookSubscriptionSecret
);
