/**
 * @module
 * `admin-key`, through the mounted app: the shared key signs in, nothing else does, and a second
 * sign-in module refuses to boot beside it.
 *
 * Runs on the empty tier, where `admin-key` is the only sign-in module: a tree that also holds
 * `account` cannot build an app with the key set, which is what the last case proves with a
 * stand-in.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { apiWithEnv } from '@tests/api';
import { assertConfigIn } from '@infrastructure/config/define';
import { adminKeyConfig } from '../../config';

setupTestDb();

/** 32 bytes as hex, the shortest key the config accepts. */
const KEY = 'ab'.repeat(32);

/** A note body the create route accepts. */
const A_NOTE = { title: 'First', body: 'Hello' };

describe('POST /notes with the admin key', () => {
    it('creates a note for the right key', async () => {
        const response = await apiWithEnv({ NODE_ADMIN_KEY: KEY })
            .post('/notes')
            .set('Authorization', `Bearer ${KEY}`)
            .send(A_NOTE);

        expect(response.status).toBe(201);
    });

    it('answers 401 for a wrong key', async () => {
        const response = await apiWithEnv({ NODE_ADMIN_KEY: KEY })
            .post('/notes')
            .set('Authorization', `Bearer ${'cd'.repeat(32)}`)
            .send(A_NOTE);

        expect(response.status).toBe(401);
    });

    it('answers 401 when no key is set, even to a bearer that looks like one', async () => {
        const response = await apiWithEnv({ NODE_ADMIN_KEY: undefined })
            .post('/notes')
            .set('Authorization', `Bearer ${KEY}`)
            .send(A_NOTE);

        expect(response.status).toBe(401);
    });

    it('answers 401 without any credential', async () => {
        const response = await apiWithEnv({ NODE_ADMIN_KEY: KEY }).post('/notes').send(A_NOTE);

        expect(response.status).toBe(401);
    });
});

describe('GET /admin-key', () => {
    it('answers 204 for the right key', async () => {
        const response = await apiWithEnv({ NODE_ADMIN_KEY: KEY })
            .get('/admin-key')
            .set('Authorization', `Bearer ${KEY}`);

        expect(response.status).toBe(204);
        expect(response.text).toBe('');
    });

    it('answers 401 for a wrong key', async () => {
        const response = await apiWithEnv({ NODE_ADMIN_KEY: KEY })
            .get('/admin-key')
            .set('Authorization', `Bearer ${'cd'.repeat(32)}`);

        expect(response.status).toBe(401);
    });

    it('answers 401 without any credential', async () => {
        const response = await apiWithEnv({ NODE_ADMIN_KEY: KEY }).get('/admin-key');

        expect(response.status).toBe(401);
    });
});

/** The boot gate over this module's own slice, as a deployment (`production`) runs it. */
const bootWith = (key: string | undefined) => () =>
    assertConfigIn([adminKeyConfig.slice], { NODE_ENV: 'production', NODE_ADMIN_KEY: key });

describe('the key is a boot-checked secret', () => {
    it('refuses a key shorter than 32 bytes', () => {
        expect(bootWith('too-short')).toThrow(/NODE_ADMIN_KEY/);
    });

    it('boots with no key at all, and with a long enough one', () => {
        expect(bootWith(undefined)).not.toThrow();
        expect(bootWith(KEY)).not.toThrow();
    });
});

describe('a second sign-in module beside the key', () => {
    it('refuses to register, because the kernel allows one sign-in module', () =>
        // Fresh kernel, config and module copies: the stand-in below is the only sign-in there.
        jest.isolateModulesAsync(async () => {
            const kernel = await import('@kernel/authentication');
            const { overrideEnvironment } = await import('@infrastructure/config/store');
            const { default: isolatedAdminKey } = await import('../../module');
            overrideEnvironment({ NODE_ADMIN_KEY: KEY });
            kernel.registerAuthResolver({
                fromBearer: () => Promise.resolve({ miss: 'malformed' }),
                fromCookie: () => Promise.resolve({ miss: 'malformed' }),
                watchCookie: () => Promise.resolve({ miss: 'malformed' }),
                cookieAuthenticates: () => false,
                clearDeadCookie: () => undefined
            });

            expect(() => {
                isolatedAdminKey.onRegistered();
            }).toThrow('two sign-in modules installed');
        }));
});
