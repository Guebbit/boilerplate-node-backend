/**
 * @module
 * The Account group a personal token may reach (`read:Account`, `write:Account`): the owner's own
 * profile, sessions, export status, email doors and the list of who opened their data, and never
 * another person's. Every refusal follows a call that worked with the same token, so a token that
 * never worked cannot pass for a refused one.
 *
 * Lives here, not in `account`: it makes tokens, and `personal-tokens` depends on `account`.
 */

import { readdir, stat } from 'node:fs/promises';
import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { armAuthenticator } from '@tests/authenticator';
import { cookieHeader } from '@tests/cookies';
import { decodablePng } from '@tests/images';
import { emptyFileSandbox } from '@tests/file-sandbox';
import { loginCompleting } from '@tests/http';
import { currentEnvironment } from '@infrastructure/config/store';
import * as imageWorker from '@infrastructure/adapters/image.worker';
import { createUser, userRepository, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { personalTokenFor, personalTokensModule } from '../factories';

setupTestDb();

personalTokensModule.onRegistered?.();

afterEach(() => emptyFileSandbox());

/** A request with a token, the way a script sends it. */
const withToken = (secret: string) => `Bearer ${secret}`;

/** Every file under the directories an upload passes through, so "stores nothing" is a count. */
const storedFiles = async (): Promise<string[]> => {
    const environment = currentEnvironment();
    const directories = [
        environment.NODE_UPLOAD_STAGING_PATH,
        environment.NODE_QUARANTINE_PATH,
        environment.NODE_PUBLIC_PATH
    ];
    const found = await Promise.all(
        directories.map((directory) =>
            readdir(directory ?? '', { recursive: true, withFileTypes: true }).catch(() => [])
        )
    );
    return found
        .flat()
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name);
};

/** A verified customer who has signed in once, so there is a session row and a cookie. */
const customerWithSession = async (role = 'customer', name = 'user') => {
    const user = await createUser(
        { verifiedAt: new Date(), email: `${name}@example.com`, username: name },
        role
    );
    if (role !== 'customer') await armAuthenticator(user.id);
    const login = await loginCompleting(user.email, PLAIN_PASSWORD);
    return {
        user,
        cookie: cookieHeader(login, '__Host-session'),
        // In cookie mode the login answers no bearer: the cookie is the whole session.
        bearer: login.body.token ? `Bearer ${login.body.token as string}` : undefined
    };
};

/**
 * The routes one `read:Account` opens, with what each answers the owner: the export status is a 404
 * until an export has been asked for, which still tells a permitted caller from a 403.
 */
const readRoutes = (sessionId: string) =>
    [
        ['/account', 200],
        ['/account/sessions', 200],
        [`/account/sessions/${sessionId}`, 200],
        ['/account/export', 404],
        ['/account/consultations', 200]
    ] as const;

describe.each(['jwt', 'cookie'] as const)('the Account group in %s mode', (mode) => {
    beforeEach(() => {
        setEnvironment({ NODE_SESSION_MODE: mode });
    });

    it('opens every read route to read:Account, then refuses a write with the row unchanged', async () => {
        const { user } = await customerWithSession();
        const token = await personalTokenFor(user.id, ['read:Account']);
        const sessions = await api()
            .get('/account/sessions')
            .set('Authorization', withToken(token.secret));
        expect(sessions.status).toBe(200);
        const sessionId = sessions.body.sessions[0].id as string;

        for (const [path, answer] of readRoutes(sessionId)) {
            const read = await api().get(path).set('Authorization', withToken(token.secret));
            expect([path, read.status]).toEqual([path, answer]);
        }
        const before = await userRepository.findById(user.id);
        const write = await api()
            .patch('/account')
            .set('Authorization', withToken(token.secret))
            .send({ username: 'taken-over' });

        expect(write.status).toBe(403);
        const after = await userRepository.findById(user.id);
        expect(after?.username).toBe(before?.username);
    });

    it('refuses a multipart PUT and PATCH from read:Account, and stores and queues nothing', async () => {
        const { user } = await customerWithSession();
        const token = await personalTokenFor(user.id, ['read:Account']);
        const passing = await api().get('/account').set('Authorization', withToken(token.secret));
        expect(passing.status).toBe(200);
        const png = await decodablePng();
        const digest = jest.spyOn(imageWorker, 'enqueueImageDigest');
        const filesBefore = await storedFiles();

        for (const method of ['put', 'patch'] as const) {
            const response = await api()
                [method]('/account')
                .set('Authorization', withToken(token.secret))
                .field('username', 'taken-over')
                .attach('imageUpload', png, { filename: 'me.png', contentType: 'image/png' });
            expect([method, response.status]).toEqual([method, 403]);
        }

        expect(await storedFiles()).toEqual(filesBefore);
        // A refused upload that was parsed first leaves the staging folder behind even once the file is gone.
        await expect(stat(currentEnvironment().NODE_UPLOAD_STAGING_PATH ?? '')).rejects.toThrow();
        expect(digest).not.toHaveBeenCalled();
        digest.mockRestore();
    });

    it('opens GET and PATCH to write:Account, which answers a read as well', async () => {
        const { user } = await customerWithSession();
        const token = await personalTokenFor(user.id, ['write:Account']);

        const read = await api().get('/account').set('Authorization', withToken(token.secret));
        const write = await api()
            .patch('/account')
            .set('Authorization', withToken(token.secret))
            .send({ username: 'renamed-by-script' });

        expect(read.status).toBe(200);
        expect(write.status).toBe(200);
        const renamed = await userRepository.findById(user.id);
        expect(renamed?.username).toBe('renamed-by-script');
    });

    it('answers 403 on every Account route to a token that holds only a webhooks rule', async () => {
        const { user } = await customerWithSession('manager');
        const token = await personalTokenFor(user.id, ['read:WebhookSubscription']);
        const passing = await api()
            .get('/webhooks/subscriptions')
            .set('Authorization', withToken(token.secret));
        expect(passing.status).toBe(200);
        const sessionId = '507f1f77bcf86cd799439011';

        const routes = [
            ...readRoutes(sessionId).map(([path]) => ['get', path] as const),
            ['put', '/account'],
            ['patch', '/account'],
            ['delete', '/account/email-change'],
            ['post', '/account/email-change/resend'],
            ['post', '/account/email-verification/resend']
        ] as const;
        for (const [method, path] of routes) {
            const request = api()[method](path).set('Authorization', withToken(token.secret));
            const response = await (method === 'put' || method === 'patch'
                ? request.send({})
                : request);
            expect([method, path, response.status]).toEqual([method, path, 403]);
        }
    });

    it('marks no session current for a token, even with the owner’s own cookie beside it', async () => {
        const { user, cookie, bearer } = await customerWithSession();
        const token = await personalTokenFor(user.id, ['read:Account']);
        // The control: the session itself, as its own mode carries it, sees its own row as current.
        const asSession = await api()
            .get('/account/sessions')
            .set('Cookie', cookie)
            .set('Authorization', mode === 'jwt' && bearer ? bearer : '');
        expect(asSession.status).toBe(200);
        expect(asSession.body.sessions.map((row: { current: boolean }) => row.current)).toContain(
            true
        );

        const asToken = await api()
            .get('/account/sessions')
            .set('Authorization', withToken(token.secret))
            .set('Cookie', cookie);

        expect(asToken.status).toBe(200);
        expect(asToken.body.sessions.length).toBeGreaterThan(0);
        expect(asToken.body.sessions.map((row: { current: boolean }) => row.current)).not.toContain(
            true
        );
    });
});

describe.each(['customer', 'admin'] as const)(
    'a %s’s token reaches the owner’s rows only',
    (role) => {
        it('lists the owner’s profile and sessions, never a stranger’s', async () => {
            const { user } = await customerWithSession(role);
            await customerWithSession('customer', 'stranger');
            const token = await personalTokenFor(user.id, ['read:Account']);

            const profile = await api()
                .get('/account')
                .set('Authorization', withToken(token.secret));
            const sessions = await api()
                .get('/account/sessions')
                .set('Authorization', withToken(token.secret));

            expect(profile.status).toBe(200);
            expect(profile.body.email).toBe(user.email);
            expect(sessions.status).toBe(200);
            expect(sessions.body.sessions).toHaveLength(1);
            const ownSession = await api()
                .get(`/account/sessions/${sessions.body.sessions[0].id as string}`)
                .set('Authorization', withToken(token.secret));
            expect(ownSession.status).toBe(200);
        });

        it('answers 404 on a session that is another person’s', async () => {
            const { user } = await customerWithSession(role);
            const stranger = await customerWithSession('customer', 'stranger');
            const token = await personalTokenFor(user.id, ['read:Account']);
            const strangersToken = await personalTokenFor(stranger.user.id, ['read:Account']);
            const theirs = await api()
                .get('/account/sessions')
                .set('Authorization', withToken(strangersToken.secret));
            expect(theirs.status).toBe(200);
            const mine = await api()
                .get('/account/sessions')
                .set('Authorization', withToken(token.secret));
            expect(mine.status).toBe(200);

            const crossed = await api()
                .get(`/account/sessions/${theirs.body.sessions[0].id as string}`)
                .set('Authorization', withToken(token.secret));

            expect(crossed.status).toBe(404);
        });
    }
);

describe('what a token says about itself', () => {
    it('lists its own rules as abilities, not its owner’s, and carries no idle countdown', async () => {
        // A staff owner: an idle timeout applies to them, so its absence is the token's doing.
        const { user, cookie, bearer } = await customerWithSession('editor', 'editor');
        const token = await personalTokenFor(user.id, ['read:Account']);
        const asSession = await api()
            .get('/account')
            .set(bearer ? { Authorization: bearer } : { Cookie: cookie });
        expect(asSession.status).toBe(200);
        expect(asSession.body.activity).toHaveProperty('idleTimeoutSeconds');

        const response = await api().get('/account').set('Authorization', withToken(token.secret));

        expect(response.status).toBe(200);
        const rules = JSON.stringify(response.body.abilities.tenant);
        expect(rules).toContain('Account');
        expect(rules).not.toContain('Note');
        expect(response.body.activity.lastActiveAt).toEqual(expect.any(String));
        expect(response.body.activity).not.toHaveProperty('idleTimeoutSeconds');
        expect(response.body.activity).not.toHaveProperty('idleRemainingSeconds');
    });
});
