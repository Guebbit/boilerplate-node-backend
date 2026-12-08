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
 * no account to create or sign in, so every "signed in" helper resolves to the key's holder, and a
 * persona the tier cannot make is refused by the type.
 */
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

/**
 * The key's holder, signed in, under a role name. Only `admin` exists here.
 *
 * @param _role - `admin`
 */
export const authenticateAsRole = (_role: 'admin'): Promise<AuthenticatedTestUser> =>
    authenticateAs('admin');
