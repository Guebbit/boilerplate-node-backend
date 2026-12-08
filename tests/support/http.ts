/**
 * HTTP-level test harness.
 *
 * The unit suites call services and repositories directly. These helpers drive the app the way
 * a client does — through routing, middleware, auth, serialization and the error handler — which
 * is the only layer where a response can be compared to `openapi.yaml`.
 *
 * `src/app.ts`'s `createApp()` builds the fully mounted express app synchronously and
 * starts no server, no Mongo connection, no Redis and no queue — only calling its own `boot`/
 * `start` would. The database comes from `setupTestDb()` (in-memory Mongo); Redis is genuinely
 * optional, because `getCacheValue` resolves `undefined` on any failure and the request is
 * treated as a cache miss.
 *
 * On the empty tier the app is built with an admin key and the one caller that key makes: there is
 * no account to create or sign in, so `authenticateAs` resolves to the key's holder. A role other
 * than `admin` (`authenticateAsRole`) is a bearer the identity step of the admin-key module is
 * made to accept for the length of one test; every guard behind it stays the real one.
 */
import { createHash } from 'node:crypto';
import type { AuthContext } from '@types';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { adminKeyResolver } from '@modules/admin-key/resolver';
import { asRole } from './callers';
import { apiWithEnv } from './api';

/** The admin key every app built here runs with: 32 bytes as hex, the shortest accepted. */
export const ADMIN_KEY = 'ab'.repeat(32);

/** The id the key's holder signs in as, a fixed value `admin-key` defines. */
export const ADMIN_USER_ID = '000000000000000000000001';

/**
 * A fresh supertest agent over an app built with the admin key. Built per call: the key lives in
 * the config slices, which a test's reset clears, so an app built once would lose it after the
 * first test.
 */
export const api = () => apiWithEnv({ NODE_ADMIN_KEY: ADMIN_KEY });

/** What every `authenticateAs*` helper resolves to: the key's holder and the bearer it sends. */
interface AuthenticatedTestUser {
    /** The account the key stands for: only its id. */
    user: { id: string };
    /** The bare key. */
    token: string;
    /** The key as an `Authorization` header value, ready to pass to `.set()`. */
    bearer: `Bearer ${string}`;
}

/**
 * The key's holder, signed in. The only persona the tier has is the administrator.
 *
 * @param _role - `admin`, the one persona
 */
export const authenticateAs = (_role: 'admin' = 'admin'): Promise<AuthenticatedTestUser> =>
    Promise.resolve({
        user: { id: ADMIN_USER_ID },
        token: ADMIN_KEY,
        bearer: `Bearer ${ADMIN_KEY}`
    });

/** What a role's bearer starts with; the rest of the token is the role's name. */
const ROLE_TOKEN_PREFIX = 'role:';

/**
 * The id a role signs in as: a fixed ObjectId per role, so two roles are two callers (an
 * idempotency key is scoped by `caller.id`, and a note stores its owner as an ObjectId).
 *
 * @param role - the persona's name
 */
const roleUserId = (role: string): string =>
    createHash('sha256').update(`persona:${role}`).digest('hex').slice(0, 24);

/**
 * The caller a role's bearer stands for: the preset role, inside the deployment's one tenant.
 *
 * @param role - the persona's name
 */
const roleContext = (role: string): AuthContext => ({
    ...asRole(role, roleUserId(role)),
    tenantId: DEPLOYMENT_TENANT_ID
});

/**
 * The admin-key module's identity step, as it was before a test replaced it. Captured at load,
 * so the replacement can hand every other token back to the real one.
 */
const realFromBearer = adminKeyResolver.fromBearer.bind(adminKeyResolver);

/** The spy standing in for the identity step during one test, so `afterEach` restores exactly it. */
let roleIdentity: jest.SpyInstance | undefined;

/**
 * Makes `role:<name>` a token the identity step accepts, and sends every other token (the admin
 * key, a wrong key) to the real step. Only identity is faked: `getAuth`, `isAuth`,
 * `requirePermission` and the ability check run for real.
 */
beforeEach(() => {
    roleIdentity = jest
        .spyOn(adminKeyResolver, 'fromBearer')
        .mockImplementation((token) =>
            token.startsWith(ROLE_TOKEN_PREFIX)
                ? Promise.resolve({ ok: roleContext(token.slice(ROLE_TOKEN_PREFIX.length)) })
                : realFromBearer(token)
        );
});

/** Puts the real identity step back, so no test sees another's persona. Only this spy: a file's own mocks stay. */
afterEach(() => {
    roleIdentity?.mockRestore();
    roleIdentity = undefined;
});

/**
 * Signs a persona in: `admin` is the key's holder, any other role is a caller of that role.
 *
 * @param role - a preset tenant role (`editor`, `manager`, …) or an audience (`customer`, `unverified`)
 */
export const authenticateAsRole = (role: string): Promise<AuthenticatedTestUser> => {
    if (role === 'admin') return authenticateAs('admin');
    const token = `${ROLE_TOKEN_PREFIX}${role}`;
    return Promise.resolve({
        user: { id: roleUserId(role) },
        token,
        bearer: `Bearer ${token}`
    });
};
