import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Router } from 'express';
import type { CredentialKind } from '@types';
import { effectiveRouteTable, type PermissionAsk } from '@tests/routes';
import { findRule, ruleId } from '@kernel/permissions';
import { routersOfModule } from '@tests/routed-modules';
import { MODULES_ROOT } from '@tests/paths';

jest.mock('@infrastructure/http/middlewares/cache', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').cacheMock()
);
jest.mock('@infrastructure/http/middlewares/route-flag', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').routeFlagMock()
);
jest.mock('@infrastructure/http/middlewares/upload', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').storageMock()
);
jest.mock('@infrastructure/http/middlewares/rate-limit', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').securityMock()
);

/**
 * Guard: a controller that reads `request.authContext!` is mounted behind `isAuth` or `isAuthOrOwnerToken`.
 *
 * Claim:    `Request.authContext` is optional, correctly: absent until the auth middleware resolves
 *           it. A `!` read claims the route is authenticated, the half no type can carry because
 *           it lives in `routes.ts`. A controller that starts reading the caller on a public route
 *           fails here, not as `undefined.id` at runtime.
 * Guards:   `isAuth` and `isAuthOrOwnerToken`, and NOT `isAuthOrCredential`, deliberately. An `sk_...`
 *           key resolves to `request.caller` with no `authContext`, so a `!` read behind the
 *           credential guard is the same broken claim. A personal token carries its owner's
 *           `authContext`, which is why the owner-token guard is sound. Widening the filter to the
 *           credential guard would delete the only check between that split and a 500.
 * Routes:   "which routes are unauthenticated" comes from {@link effectiveRouteTable}, not
 *           `routes.ts` as text. Regexing the source answers a weaker question: a guard written
 *           through a variable, a spread or a multi-line `router.use` reads as unguarded, while
 *           Express has already resolved every spelling to the same stack.
 */

/** Every module directory under `src/modules/`, router or not. */
const moduleNames = (): string[] => readdirSync(MODULES_ROOT);

/**
 * A non-null ASSERTION of `authContext` — `request.authContext!` or, after destructuring,
 * `authContext!` — never an optional read (`authContext?.x`, or `authContext` passed as an
 * optional parameter to a helper like `callerScope`). Those stay unflagged on purpose: a route
 * behind `isAuthOrCredential` legitimately reads `authContext` when it is there and falls back
 * to `caller` when it is not, which is the whole point of the split guard. Matched on
 * `authContext!` alone, not `request.authContext!`, so destructuring `const { authContext } =
 * request` first does not hide the same assertion from this check.
 */
const ASSERTS_AUTH_CONTEXT = /\bauthContext!/;

/** Controllers that assert an auth context, by exported handler name. */
const handlersReadingAuthContext = (moduleRoot: string): Set<string> => {
    const controllers = path.join(moduleRoot, 'controllers');
    if (!existsSync(controllers)) return new Set();

    const names = new Set<string>();
    for (const file of readdirSync(controllers).filter((f) => f.endsWith('.ts'))) {
        const source = readFileSync(path.join(controllers, file), 'utf8');
        if (!ASSERTS_AUTH_CONTEXT.test(source)) continue;
        for (const [, name] of source.matchAll(/export const (\w+) = /g)) names.add(name);
    }
    return names;
};

/**
 * Every handler name mounted on a route that {@link effectiveRouteTable} does not report as
 * carrying `isAuth` — router-level or per-route, in the same order a real request sees them.
 */
const handlersMountedUnauthenticated = (router: Router): Set<string> => {
    const mounted = new Set<string>();
    for (const row of effectiveRouteTable(router)) {
        const guards = new Set([...row.applies, ...row.chain]);
        if (guards.has('isAuth') || guards.has('isAuthOrOwnerToken')) continue;
        for (const handler of row.chain) mounted.add(handler);
    }
    return mounted;
};

/** The credential kinds each guard admits besides a session. */
const KINDS_ADMITTED: Record<string, readonly CredentialKind[]> = {
    isAuthOrCredential: ['api_key', 'personal_token'],
    isAuthOrOwnerToken: ['personal_token']
};

/** A rule asked behind a credential guard, with the kinds that guard admits. */
interface CredentialAsk extends PermissionAsk {
    admits: readonly CredentialKind[];
}

/**
 * Every rule a `requirePermission` guard asks for on a route mounted behind `isAuthOrCredential` or
 * `isAuthOrOwnerToken`, module by module — router-level `use` or per-route, same lookup
 * {@link handlersMountedUnauthenticated} makes for `isAuth`.
 */
const permissionsBehindCredentialGuard = (router: Router): CredentialAsk[] =>
    effectiveRouteTable(router)
        .flatMap((row) => {
            const guards = new Set([...row.applies, ...row.chain]);
            const admits = Object.entries(KINDS_ADMITTED)
                .filter(([guard]) => guards.has(guard))
                .flatMap(([, kinds]) => kinds);
            return row.permissions.map((ask) => ({ ...ask, admits }));
        })
        .filter((ask) => ask.admits.length > 0);

describe('every controller reading the caller is mounted behind isAuth', () => {
    it('finds no handler asserting an auth context its route does not guarantee', () => {
        const offenders = moduleNames().flatMap((name) => {
            const reading = handlersReadingAuthContext(path.join(MODULES_ROOT, name));
            if (reading.size === 0) return [];

            return routersOfModule(name)
                .flatMap((router) => [...handlersMountedUnauthenticated(router)])
                .filter((handler) => reading.has(handler))
                .map((handler) => `${name}: ${handler}`);
        });

        expect(offenders).toEqual([]);
    });
});

/**
 * The other half of the credential guards' own docblock claim (`src/kernel/middlewares/
 * authorizations.ts`): every guard behind it asks for a tenant-scoped rule. A platform rule is
 * refused to a credential whatever it holds, which is real breakage the first time a credential
 * reaches the route — not a policing rule. An owner condition is fine: a key's `caller.id` is its
 * own id, so `$caller.id` resolves for a key as for a session.
 */
describe('every requirePermission behind a credential guard asks for a tenant rule', () => {
    it('finds no rule pinned to the platform', () => {
        const offenders = moduleNames().flatMap((name) => {
            return routersOfModule(name)
                .flatMap((router) => permissionsBehindCredentialGuard(router))
                .filter((ask) => {
                    const declared = findRule(ruleId(ask.action, ask.subject));
                    return declared?.scope !== 'tenant';
                })
                .map((ask) => `${name}: ${ruleId(ask.action, ask.subject)}`);
        });

        expect(offenders).toEqual([]);
    });

    it('finds no rule marked off for a kind its guard admits, which would be a flag that lies', () => {
        const lying = moduleNames().flatMap((name) => {
            return routersOfModule(name)
                .flatMap((router) => permissionsBehindCredentialGuard(router))
                .filter((ask) => {
                    const mark = findRule(ruleId(ask.action, ask.subject))?.credential;
                    if (mark === undefined) return false;
                    return mark === false || mark.notFor.some((kind) => ask.admits.includes(kind));
                })
                .map((ask) => `${name}: ${ruleId(ask.action, ask.subject)}`);
        });

        expect(lying).toEqual([]);
    });
});
