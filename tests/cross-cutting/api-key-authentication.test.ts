/**
 * Can an `sk_...` credential actually REACH a route, and only the right ones.
 *
 * `getAuth` resolving a credential and `requirePermission` checking its key are each proven on
 * their own — the api-key suite drives `resolveCredential` directly, the contract suite drives
 * the admin routes with a SESSION token — but neither proves the identity GUARD between them
 * actually admits a credential onto a route built to accept one. This file is that middle link,
 * over the real mounted chain.
 *
 * Two halves, and the second is the one that keeps the first true:
 *
 * 1. A real credential, over the real Express chain, against real routes — allowed where its key
 *    matches, 403 where it does not, 401 on a route whose subject is the caller themselves.
 * 2. That no `routes.ts` mounts BOTH `isAuth` and `isAuthOrCredential`, so which routes admit a credential stays a
 *    property of the router file rather than of the line a route happens to sit on.
 *
 * The other half of the mount rule — that no controller behind `isAuthOrCredential` reads
 * `request.authContext` — belongs to `tests/cross-cutting/authenticated-controllers.test.ts`,
 * which asks it per ROUTE off Express's own resolved stack rather than per file off the source
 * text, and so needs no list of exceptions to stay true.
 *
 * @see docs/understand/security.md#machine-to-machine-credentials
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { isDeployed, MODULES_ROOT } from '@tests/paths';
import { credentialHolding } from '@tests/credentials';

setupTestDb();

describe('an api key over the real chain', () => {
    it('reaches a tenant route its permission covers', async () => {
        const secret = await credentialHolding(['read:User']);

        const response = await api().get('/users').set('Authorization', `Bearer ${secret}`);

        // The credential must clear the identity guard, not just the permission check below it.
        expect(response.status).toBe(200);
    });

    /**
     * `getAuth` hands a resolved key to its own budget, and a budget the request passed names
     * itself in `RateLimit-Policy`. Without that hand-off only the global budget shows.
     */
    it("counts against the key's own request budget", async () => {
        const secret = await credentialHolding(['read:User']);

        const response = await api().get('/users').set('Authorization', `Bearer ${secret}`);

        expect(response.status).toBe(200);
        expect(response.headers['ratelimit-policy']).toContain('"api-key";');
    });

    /**
     * 403, not 401, and the difference is the whole point of splitting the two guards: the
     * credential authenticated fine, it just does not hold this key. A 401 here would mean the
     * identity guard rejected a valid credential, the same failure at a different status.
     */
    it('is refused with 403 on a tenant route its permission does not cover', async () => {
        const secret = await credentialHolding(['read:User']);

        const response = await api()
            .get('/webhooks/subscriptions')
            .set('Authorization', `Bearer ${secret}`);

        expect(response.status).toBe(403);
    });

    /**
     * A route whose subject is the CALLER, not the tenant. These read `request.authContext!.id`,
     * an assertion sound only because `isAuth` admits nothing without a session — so the right
     * answer is 401, and the thing that must never happen is a 500 from a credential getting
     * through to a controller that assumes a user.
     */
    it.each(
        [
            { method: 'GET', route: '/account/sessions', owner: 'account' },
            { method: 'GET', route: '/account', owner: 'account' }
        ]
            // A route of a module that is not deployed has nothing to answer 401.
            .filter(({ owner }) => isDeployed(owner))
            .map(({ method, route }) => [method, route])
    )('answers 401, never 500, on %s %s', async (method, route) => {
        const secret = await credentialHolding(['read:User']);

        const response = await api()
            [method.toLowerCase() as 'get'](route)
            .set('Authorization', `Bearer ${secret}`);

        expect(response.status).toBe(401);
    });

    /** A secret that never existed authenticates as nobody, and gets the guard's 401. */
    it('refuses an unknown credential', async () => {
        const response = await api()
            .get('/users')
            .set('Authorization', 'Bearer sk_not_a_real_credential_at_all');

        expect(response.status).toBe(401);
    });

    /** A public route (a core one, so the case holds with the shop removed) refuses a bad `sk_` key too, instead of serving it as anonymous (RFC 6750 §3.1). */
    it('refuses an unknown credential on a public route, naming the failure', async () => {
        const response = await api()
            .get('/account/oauth/not-a-provider')
            .set('Authorization', 'Bearer sk_not_a_real_credential_at_all');

        expect(response.status).toBe(401);
        expect(response.headers['www-authenticate']).toBe('Bearer error="invalid_token"');
    });

    /**
     * Only an `sk_` key is refused: on a `security: []` operation a stale session bearer still
     * browses as anonymous.
     */
    it('still serves a public route to an expired session bearer', async () => {
        const response = await api()
            .get('/account/oauth/not-a-provider')
            .set('Authorization', 'Bearer not.a.session');

        // Served as anonymous: no such provider (404), which is not a 401.
        expect(response.status).toBe(404);
    });

    /**
     * Minting credentials stays a human act. `api-keys` reads no `authContext` and so passes the
     * mechanical test for opening up — it is closed by decision, because a credential that can
     * mint credentials never has to be rotated.
     */
    it('cannot mint another credential with a credential', async () => {
        // `create:ApiKey` itself cannot be minted (step-up), so the key holds the read.
        const secret = await credentialHolding(['read:WebhookSubscription']);

        const response = await api()
            .post('/api-keys')
            .set('Authorization', `Bearer ${secret}`)
            .send({ name: 'second key', permissions: ['read:WebhookSubscription'] });

        expect(response.status).toBe(401);
    });
});

/**
 * A file's CODE, with comment lines dropped.
 *
 * The rule below matches guard names, and every deliberate exclusion carries a comment NAMING the
 * guard it chose not to mount — `orders` and `api-keys` each say why in prose. A raw-text match
 * reads those as mounts and reports the two best-documented decisions in the codebase as
 * violations.
 */
const codeOf = (file: string): string =>
    readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => {
            const trimmed = line.trimStart();
            return (
                !trimmed.startsWith('*') && !trimmed.startsWith('//') && !trimmed.startsWith('/*')
            );
        })
        .join('\n');

/**
 * The rule that keeps the split honest as routes are added. Source-level, because it is a
 * property of how a module is WRITTEN — a request-level test can only reach the routes someone
 * remembered to add to it.
 */
describe('the guard split', () => {
    const routeFiles = readdirSync(MODULES_ROOT)
        .map((name) => ({ name, file: path.join(MODULES_ROOT, name, 'routes.ts') }))
        .filter(({ file }) => existsSync(file));

    /**
     * Exactly one identity guard per `routes.ts`. Mounting both is not a compile error and not
     * obviously wrong on the page, but it means some routes admit credentials and some do not
     * with nothing saying which — the state this suite exists to prevent.
     */
    it.each(routeFiles)('$name mounts one kind of identity guard, not both', ({ file }) => {
        const mounts = codeOf(file);

        expect(/\bisAuth\b/.test(mounts) && /\bisAuthOrCredential\b/.test(mounts)).toBe(false);
    });
});
