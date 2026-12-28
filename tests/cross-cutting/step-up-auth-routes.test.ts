/**
 * One app-wide guard: every identity route below carries `requireFreshAuth` or
 * `requireFreshAuthWhen`, at its assigned tier (critical or sensitive), stated once so a future
 * route inherits the property instead of someone remembering it.
 *
 * Both ways: every `STEP_UP_ROUTES` entry must still be a mounted route (no stale table), and
 *            every mounted route carrying the guard must be IN the table (no silent tier change,
 *            no route gated without a documented reason).
 * Other half: on the keys. A route mounts this guard when freshness belongs to the ROUTE (checking
 *            out, changing your own address, ending every session): about the caller's own record,
 *            which no permission key names. Where freshness belongs to the ACTION,
 *            `shared/authorization-keys.generated.yaml` says `stepUp:` and `requirePermission`
 *            enforces it: `delete:User` and `create:Refund` are there, and their routes mount
 *            nothing. `tests/unit/kernel/step-up.test.ts` covers that path; this sweep this one.
 *            One exception: the webhooks' secret reading has a permission AND this guard, because
 *            a rule's `stepUp` cannot ask for a two-factor code.
 */
import type { Router } from 'express';
import { guardsOn, routeSignatures } from '@tests/routes';

jest.mock('@infrastructure/http/middlewares/cache', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').cacheMock()
);
jest.mock('@infrastructure/http/middlewares/rate-limit', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').securityMock()
);
jest.mock('@infrastructure/http/middlewares/upload', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').storageMock()
);
jest.mock('@kernel/middlewares/authorizations', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').authGuardsMock()
);

import { router as accountRouter } from '@modules/account/routes';
import { router as usersRouter } from '@modules/users/routes';
import { router as webhookSecretRouter } from '@modules/webhooks/secret-routes';

/**
 * The core routers with identity or role routes, and the webhooks' secret door, keyed the same way
 * `STEP_UP_ROUTES` is.
 */
const ROUTERS: Record<string, Router> = {
    account: accountRouter,
    users: usersRouter,
    webhooks: webhookSecretRouter
};

/**
 * Every money/identity route, keyed `${module} ${METHOD} ${path}`, mapped to the
 * exact guard label {@link authGuardsMock} records for it — unconditional at its tier, or
 * conditional (`requireFreshAuthWhen`) for the one route where freshness depends on what changed.
 */
const STEP_UP_ROUTES: Record<string, string[]> = {
    /**
     * The conditional guard asks an account with a second factor for an `otp`; the unconditional
     * one after it is the only gate an account without one meets.
     */
    'account DELETE /': [`requireFreshAuthWhen(critical)`, `requireFreshAuth(critical)`],
    /**
     * Only for an account with a second factor armed (the otp demand): the plain password change
     * of an account without one is gated by the current password alone, as before.
     */
    'account POST /password': [`requireFreshAuthWhen(sensitive)`],
    /**
     * The email is a sign-in and recovery channel: always a fresh session, and the code on top for
     * an armed account. `PUT`/`PATCH /account` no longer carry it, so they ask nothing.
     */
    'account POST /email-change': [
        `requireFreshAuthWhen(sensitive)`,
        `requireFreshAuth(sensitive)`
    ],
    'account DELETE /sessions': [`requireFreshAuth(sensitive)`],
    // Disconnecting a provider removes a way into the account: an identity change, sensitive tier.
    'account POST /oauth/links/:provider': [`requireFreshAuth(sensitive)`],
    'account DELETE /oauth/links/:provider': [`requireFreshAuth(sensitive)`],
    'account DELETE /sessions/:sessionId': [`requireFreshAuth(sensitive)`],
    /**
     * The data export adopts this same guard in place of a bespoke password check — see the
     * route's own comment in `account/routes.ts`.
     */
    'account POST /export': [`requireFreshAuth(sensitive)`],
    'account GET /export/file': [`requireFreshAuth(sensitive)`],
    /**
     * Enrolling, confirming or disabling a second factor is itself a sensitive action —
     * critical tier, same as `DELETE /` and the checkout/payment routes above.
     */
    'account POST /2fa/methods/:method/setup': [`requireFreshAuth(critical)`],
    'account POST /2fa/methods/:method/send': [`requireFreshAuth(critical)`],
    'account POST /2fa/methods/:method/confirm': [`requireFreshAuth(critical)`],
    'account POST /2fa/methods/:method/remove': [`requireFreshAuth(critical)`],
    'account POST /2fa/disable': [`requireFreshAuth(critical)`],
    /**
     * Regenerating backup codes discards the old set — the same stolen-but-fresh-session risk
     * as disabling a factor.
     */
    'account POST /2fa/backup-codes': [`requireFreshAuth(critical)`],
    /**
     * Creating an account with a role widens a person's powers: the same critical tier minting an
     * API key asks, and a create that names none is never prompted. So is activating or
     * deactivating an account, since the role stays and the power comes or goes. The role door
     * (`assign-role`, `revoke-role`) is the other half: `assign:Role` carries its own `stepUp`.
     */
    'users POST /': [`requireFreshAuthWhen(critical)`],
    'users POST /:id/activate': [`requireFreshAuthWhen(critical)`],
    'users POST /:id/deactivate': [`requireFreshAuthWhen(critical)`],
    /**
     * Reading a webhook's secret hands back a live credential: a permission of its own, and a
     * sign-in that is fresh and included a code. The label does not show the code; the contract
     * case does.
     */
    'webhooks GET /subscriptions/:id/secrets/:secretId': [`requireFreshAuth(critical)`]
};

/** Every step-up label actually mounted on a router, keyed the same way as {@link STEP_UP_ROUTES}. */
const mountedStepUps = (): Record<string, string[]> => {
    const found: Record<string, string[]> = {};

    for (const [moduleName, router] of Object.entries(ROUTERS))
        for (const signature of routeSignatures(router)) {
            /**
             * Every step-up on the route, not the first: DELETE /account carries a conditional
             * guard AND an unconditional one, and the second is the only gate without 2FA.
             */
            const stepUps = guardsOn(router, signature).filter(
                (entry) =>
                    entry.startsWith('requireFreshAuth(') ||
                    entry.startsWith('requireFreshAuthWhen(')
            );
            if (stepUps.length > 0) found[`${moduleName} ${signature}`] = stepUps;
        }

    return found;
};

describe('step-up auth guards exactly the routes it is declared for', () => {
    it('has no stale entry — every listed route is still mounted', () => {
        const mounted = new Set(
            Object.entries(ROUTERS).flatMap(([moduleName, router]) =>
                routeSignatures(router).map((signature) => `${moduleName} ${signature}`)
            )
        );

        expect(Object.keys(STEP_UP_ROUTES).filter((key) => !mounted.has(key))).toEqual([]);
    });

    it.each(Object.entries(STEP_UP_ROUTES))('%s carries %j', (key, expectedLabels) => {
        const [moduleName, ...rest] = key.split(' ');
        const signature = rest.join(' ');

        expect(guardsOn(ROUTERS[moduleName], signature)).toEqual(
            expect.arrayContaining(expectedLabels)
        );
    });

    it('mounts the guard on exactly this table — nowhere else, at no other tier', () => {
        expect(mountedStepUps()).toEqual(STEP_UP_ROUTES);
    });
});
