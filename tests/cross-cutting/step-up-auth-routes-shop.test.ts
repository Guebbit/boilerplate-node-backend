/**
 * The shop half of the step-up sweep; the core half is `tests/cross-cutting/step-up-auth-routes.test.ts`.
 *
 * One app-wide guard: every money route below carries `requireFreshAuth` or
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

import { router as cartRouter } from '@modules/cart/routes';
import { router as paymentsRouter } from '@modules/payments/routes';
import { router as deliveryRouter } from '@modules/delivery/routes';
import { router as returnsRouter } from '@modules/returns/routes';
import { router as ordersRouter } from '@modules/orders/routes';

/** The shop routers with money routes, keyed the same way `STEP_UP_ROUTES` is. */
const ROUTERS: Record<string, Router> = {
    cart: cartRouter,
    payments: paymentsRouter,
    delivery: deliveryRouter,
    returns: returnsRouter,
    orders: ordersRouter
};

/**
 * Every money/identity route, keyed `${module} ${METHOD} ${path}`, mapped to the
 * exact guard label {@link authGuardsMock} records for it — unconditional at its tier, or
 * conditional (`requireFreshAuthWhen`) for the one route where freshness depends on what changed.
 */
const STEP_UP_ROUTES: Record<string, string[]> = {
    'cart POST /checkout': [`requireFreshAuth(critical)`],
    'payments POST /': [`requireFreshAuth(critical)`],
    'payments POST /:id/confirm': [`requireFreshAuth(critical)`],
    /**
     * The sync settles money just as the confirm does, from the provider's answer rather than
     * from a method the caller supplied — so it sits at the same tier, not a lower one.
     */
    'payments POST /:id/sync': [`requireFreshAuth(critical)`],
    /**
     * A remainder cancel by a caller holding the refund key is staff's money-out door, at that
     * key's own tier; the buyer's own withdrawal, on the same route, is never prompted.
     */
    'returns POST /': [`requireFreshAuthWhen(critical)`],
    /**
     * An operator's cancel can keep or refund a paid order's money; a customer's own is never
     * prompted (the predicate asks `update:Order`).
     */
    'orders POST /:id/cancel': [`requireFreshAuthWhen(critical)`]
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
