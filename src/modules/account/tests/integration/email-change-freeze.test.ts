/**
 * @module
 * The seven days an email change can be undone: the account cannot change its address again, nobody
 * else can take the old one, and a change still waiting ends with its link. Driven through the
 * routes, the way a thief and the owner would.
 *
 * @see docs/modules/account-proof-and-export.md#proving-an-address
 */

import { SignJWT, generateKeyPair } from 'jose';
import { api, loginBearer } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { advanceDate, freezeDate } from '@tests/clock';
import { cookieHeader } from '@tests/cookies';
import { gated } from '@tests/gate';
import {
    createAdminUser,
    createUser,
    openUndoWindow,
    userRepository,
    PLAIN_PASSWORD
} from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import { longUtcDateTime } from '@infrastructure/i18n';
import { tokenRowsOf } from '../factories';

/** Every queued mail, newest last: the token of a mailed link is read off its `linkUrl`. */
const mockOutbox: { to?: string; template: string; data: Record<string, unknown> }[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn(
        (envelope: { to?: string }, template: string, data: Record<string, unknown>) => {
            mockOutbox.push({ to: envelope.to, template, data });
            return Promise.resolve();
        }
    )
}));

setupTestDb();

/** The owner's address. */
const OWNER = 'owner.address@example.com';

/** Where the thief moves the account. */
const THIEF = 'thief.address@example.com';

/** A second address of the thief's. */
const THIEF_AGAIN = 'thief.again@example.com';

/** One hour, ms. */
const HOUR = 3_600_000;

/** One day, ms. */
const DAY = 24 * HOUR;

/** The client id the stubbed Google ID token is made for. */
const GOOGLE_CLIENT_ID = 'freeze-google-client';

/** Gives the stubbed ID tokens a well-formed RS256 signature. */
let signing: Awaited<ReturnType<typeof generateKeyPair>>;

beforeAll(async () => {
    signing = await generateKeyPair('RS256');
});

beforeEach(() => {
    setEnvironment({
        NODE_MAIL_TRANSPORT: 'outbox',
        NODE_URL: 'https://api.example/',
        NODE_FRONTEND_URL: 'https://app.example',
        NODE_OAUTH_GOOGLE_CLIENT_ID: GOOGLE_CLIENT_ID,
        NODE_OAUTH_GOOGLE_CLIENT_SECRET: 'freeze-google-secret',
        NODE_OAUTH_GITHUB_CLIENT_ID: 'freeze-github-client',
        NODE_OAUTH_GITHUB_CLIENT_SECRET: 'freeze-github-secret'
    });
    mockOutbox.length = 0;
});

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

/**
 * The token of the newest mail of one template.
 *
 * @throws {Error} when no link of that template was mailed
 */
const tokenOfLast = (template: string): string => {
    const mail = mockOutbox.findLast((queued) => queued.template === template);
    const token = /token=([^&]+)/.exec(String(mail?.data.linkUrl))?.[1];
    if (!token) throw new Error(`No ${template} link was mailed`);
    return token;
};

/** `POST /account/email-change` as a bearer. */
const requestChange = (bearer: string, email: string) =>
    api().post('/account/email-change').set('Authorization', bearer).send({ email });

/** `POST /account/email-change/resend` as a bearer. */
const resend = (bearer: string) =>
    api().post('/account/email-change/resend').set('Authorization', bearer);

/** `POST /account/email-change/confirm` with a mailed token. */
const confirm = (token: string) => api().post('/account/email-change/confirm').send({ token });

/** `POST /account/email-change/undo` with a mailed token. */
const undo = (token: string) => api().post('/account/email-change/undo').send({ token });

/** `POST /account/signup` for an address. */
const signUp = (email: string) =>
    api().post('/account/signup').send({
        username: 'newcomer',
        email,
        password: PLAIN_PASSWORD,
        passwordConfirm: PLAIN_PASSWORD,
        termsAccepted: true
    });

/** The status a request answered. */
const statusOf = (pending: PromiseLike<{ status: number }>): Promise<number> =>
    Promise.resolve(pending).then((response) => response.status);

/** One stored field of an account, hidden ones included. */
const storedField = (
    userId: string,
    key: 'email' | 'pendingEmail' | 'previousEmail' | 'emailUndoUntil' | 'emailChangeRequestedAt'
) => userRepository.findByIdWithCredentials(userId).then((stored) => stored?.[key]);

/** The kinds of one-time token an account holds. */
const typesOf = (userId: string) => tokenRowsOf(userId).then((rows) => rows.map((row) => row.type));

/** A proved account and the links its first change request mailed. */
const requested = async () => {
    const user = await createUser({ email: OWNER, verifiedAt: new Date() });
    const bearer = await loginBearer(OWNER);
    expect(await statusOf(requestChange(bearer, THIEF))).toBe(200);
    return {
        user,
        bearer,
        undoToken: tokenOfLast('account.email-change-notice'),
        confirmToken: tokenOfLast('account.verify-request')
    };
};

/** The same, with the change confirmed: the account now holds {@link THIEF}. */
const changed = async () => {
    const stage = await requested();
    expect(await statusOf(confirm(stage.confirmToken))).toBe(204);
    return stage;
};

/** A request one hour short of its undo link's end, with the clock frozen. */
const nearlyOver = async () => {
    const stage = await requested();
    freezeDate();
    await openUndoWindow(stage.user.id, { until: new Date(Date.now() + HOUR) });
    return stage;
};

/** A signed Google ID token for one address. */
const googleIdToken = (email: string) =>
    new SignJWT({
        iss: 'https://accounts.google.com',
        aud: GOOGLE_CLIENT_ID,
        sub: 'freeze-subject',
        email,
        email_verified: true
    })
        .setProtectedHeader({ alg: 'RS256' })
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(signing.privateKey);

/** Stubs both providers' servers so each vouches for `email`. */
const mockProviders = async (email: string) => {
    const idToken = await googleIdToken(email);
    jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.startsWith('https://oauth2.googleapis.com/token'))
            return Promise.resolve(
                Response.json({ access_token: 'g', token_type: 'Bearer', id_token: idToken })
            );
        if (url.startsWith('https://github.com/login/oauth/access_token'))
            return Promise.resolve(Response.json({ access_token: 'h', token_type: 'bearer' }));
        if (url.startsWith('https://api.github.com/user/emails'))
            return Promise.resolve(Response.json([{ email, primary: true, verified: true }]));
        if (url.startsWith('https://api.github.com/user'))
            return Promise.resolve(Response.json({ id: 4242, login: 'new', name: 'New' }));
        return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
};

/** A whole federated sign-in with a provider vouching for `email`: where the browser is sent. */
const federatedSignIn = async (provider: 'google' | 'github', email: string) => {
    await mockProviders(email);
    const started = await api().get(`/account/oauth/${provider}`);
    const state = new URL(started.headers.location).searchParams.get('state') ?? '';
    const issuer = provider === 'google' ? '&iss=https%3A%2F%2Faccounts.google.com' : '';
    const response = await api()
        .get(`/account/oauth/${provider}/callback?code=a-code&state=${state}${issuer}`)
        .set('Cookie', cookieHeader(started, '__Host-oauth_state', '__Host-oauth_verifier'));
    return response.headers.location;
};

describe('a second change while the undo link lives', () => {
    it('is refused with the date, stores and mails nothing, and the owner’s link still works', async () => {
        const { user, undoToken } = await changed();
        const until = await storedField(user.id, 'emailUndoUntil');
        const thief = await loginBearer(THIEF);
        mockOutbox.length = 0;

        const second = await requestChange(thief, THIEF_AGAIN);

        expect(second.status).toBe(409);
        expect(second.body.errors).toEqual([
            expect.objectContaining({
                code: 'EMAIL_CHANGE_FROZEN',
                message: expect.stringContaining(longUtcDateTime('en', until as Date))
            })
        ]);
        expect(mockOutbox).toEqual([]);
        expect(await storedField(user.id, 'pendingEmail')).toBeUndefined();
        expect(await storedField(user.id, 'emailUndoUntil')).toEqual(until);
        expect(await statusOf(undo(undoToken))).toBe(204);
        expect(await storedField(user.id, 'email')).toBe(OWNER);
    });

    it('is refused while an undo is under way, so the undo link is not replaced', async () => {
        const { user, undoToken } = await changed();
        const thief = await loginBearer(THIEF);
        const hold = gated();
        const find = accountUserService.findByIdWithCredentials;
        jest.spyOn(accountUserService, 'findByIdWithCredentials').mockImplementationOnce(
            hold.after(find)
        );
        // Held after its link was found live, before its transaction. The thief's request is
        // closed by the first frozen check: the account reads as frozen.
        const undoing = statusOf(undo(undoToken));
        await hold.reached;

        const second = await statusOf(requestChange(thief, THIEF_AGAIN));
        hold.release();

        expect(second).toBe(409);
        await expect(undoing).resolves.toBe(204);
        expect(await storedField(user.id, 'email')).toBe(OWNER);
    });
});

/** Each door that could hand the old address to someone else, and how it refuses. */
const DOORS: readonly (readonly [string, () => Promise<void>])[] = [
    [
        'sign-up',
        async () => {
            const response = await signUp(OWNER);
            expect(response.status).toBe(409);
            expect(response.body.errors[0].code).toBe('EMAIL_ALREADY_USED');
        }
    ],
    [
        'a Google sign-up',
        async () => {
            expect(await federatedSignIn('google', OWNER)).toContain('error=account_exists');
        }
    ],
    [
        'a GitHub sign-up',
        async () => {
            expect(await federatedSignIn('github', OWNER)).toContain('error=account_exists');
        }
    ],
    [
        'staff creation',
        async () => {
            const admin = await createAdminUser({ email: 'staff@example.com' });
            const bearer = await loginBearer(admin.email);
            const response = await api()
                .post('/users')
                .set('Authorization', bearer)
                .send({ email: OWNER.toUpperCase(), username: 'made-by-staff' });
            expect(response.status).toBe(409);
        }
    ],
    [
        'another account’s change request',
        async () => {
            const other = await createUser({
                email: 'other@example.com',
                username: 'other',
                verifiedAt: new Date()
            });
            const bearer = await loginBearer(other.email);
            const response = await requestChange(bearer, OWNER);
            expect(response.status).toBe(409);
            expect(response.body.errors[0].code).toBe('EMAIL_ALREADY_USED');
        }
    ]
];

describe('the old address while the undo link lives', () => {
    it.each(DOORS)('is closed to %s, and the undo still works', async (_name, knock) => {
        const { user, undoToken } = await changed();

        await knock();

        await expect(userRepository.findOne({ email: OWNER })).resolves.toBeNull();
        expect(await statusOf(undo(undoToken))).toBe(204);
        expect(await storedField(user.id, 'email')).toBe(OWNER);
    });

    it('is refused to a change asked for before it was reserved, whose link stays live', async () => {
        const other = await createUser({
            email: 'early@example.com',
            username: 'early',
            verifiedAt: new Date()
        });
        // Asked for while nobody holds the address: sign-up does not look at pending claims.
        const early = await loginBearer(other.email);
        expect(await statusOf(requestChange(early, OWNER))).toBe(200);
        const earlyConfirm = tokenOfLast('account.verify-request');
        const { user } = await changed();

        const taken = await statusOf(confirm(earlyConfirm));

        expect(taken).toBe(409);
        expect(await storedField(other.id, 'email')).toBe('early@example.com');
        expect(await typesOf(other.id)).toContain('email-change');
        expect(await storedField(user.id, 'previousEmail')).toBe(OWNER);
    });
});

describe('a request held while a confirm lands', () => {
    // The confirm moves the session epoch, so the write refuses the request before any freeze check.
    it('is refused as an ended session, stores and mails nothing, and the undo works', async () => {
        const { user, bearer, undoToken, confirmToken } = await requested();
        const hold = gated();
        const taken = accountUserService.emailOrPendingEmailTaken;
        jest.spyOn(accountUserService, 'emailOrPendingEmailTaken').mockImplementationOnce(
            hold.after(taken)
        );
        freezeDate();
        advanceDate(61_000);
        const held = statusOf(requestChange(bearer, THIEF_AGAIN));
        await hold.reached;

        expect(await statusOf(confirm(confirmToken))).toBe(204);
        mockOutbox.length = 0;
        hold.release();

        await expect(held).resolves.toBe(401);
        expect(mockOutbox).toEqual([]);
        expect(await storedField(user.id, 'pendingEmail')).toBeUndefined();
        expect(await statusOf(undo(undoToken))).toBe(204);
    });
});

describe('an address nobody proved', () => {
    it('gets no undo link, starts no freeze and reserves nothing', async () => {
        const user = await createUser({ email: OWNER });
        const bearer = await loginBearer(OWNER);
        expect(await statusOf(requestChange(bearer, THIEF))).toBe(200);
        const notice = mockOutbox.find((mail) => mail.template === 'account.email-change-notice');
        expect(notice?.to).toBe(OWNER);
        expect(notice?.data.linkUrl).toBeUndefined();
        expect(await typesOf(user.id)).not.toContain('email-change-undo');

        expect(await statusOf(confirm(tokenOfLast('account.verify-request')))).toBe(204);

        expect(await storedField(user.id, 'previousEmail')).toBeUndefined();
        expect(await storedField(user.id, 'emailUndoUntil')).toBeUndefined();
        expect(await storedField(user.id, 'emailChangeRequestedAt')).toBeUndefined();
        expect(await statusOf(signUp(OWNER))).toBe(201);
    });
});

describe('a change still waiting when its undo link ends', () => {
    it('gets a resent link that ends with the undo link', async () => {
        const { user, bearer } = await nearlyOver();
        advanceDate(61_000);

        expect(await statusOf(resend(bearer))).toBe(200);

        const rows = await tokenRowsOf(user.id);
        const link = rows.find((row) => row.type === 'email-change');
        expect(link?.expiresAt).toEqual(await storedField(user.id, 'emailUndoUntil'));
    });

    it('is over after it: a resend does nothing and the same address can be asked for again', async () => {
        const { user } = await nearlyOver();
        advanceDate(HOUR + 1);
        const bearer = await loginBearer(OWNER);
        mockOutbox.length = 0;

        const resent = await resend(bearer);
        const again = await statusOf(requestChange(bearer, THIEF));

        expect(resent.body).toEqual({ resendAfter: 0 });
        expect(again).toBe(200);
        expect(await storedField(user.id, 'emailUndoUntil')).toEqual(
            new Date(Date.now() + 7 * DAY)
        );
    });
});

describe('the undo window', () => {
    it('opens every door once its date has passed, and a later undo restores only the address it left', async () => {
        const { user } = await changed();
        freezeDate();
        advanceDate(7 * DAY + 1);
        // The nightly sweep has not run: the old address is still stored.
        expect(await storedField(user.id, 'previousEmail')).toBe(OWNER);
        expect(await statusOf(signUp(OWNER))).toBe(201);

        const thief = await loginBearer(THIEF);
        expect(await statusOf(requestChange(thief, THIEF_AGAIN))).toBe(200);
        const undoToken = tokenOfLast('account.email-change-notice');
        expect(await statusOf(confirm(tokenOfLast('account.verify-request')))).toBe(204);
        expect(await statusOf(undo(undoToken))).toBe(204);

        expect(await storedField(user.id, 'email')).toBe(THIEF);
        expect(await storedField(user.id, 'previousEmail')).toBeUndefined();
    });

    it('forgets a lapsed old address with the next request, so undoing that one only cancels it', async () => {
        const { user } = await changed();
        freezeDate();
        advanceDate(7 * DAY + 1);
        const thief = await loginBearer(THIEF);
        expect(await statusOf(requestChange(thief, THIEF_AGAIN))).toBe(200);

        expect(await statusOf(undo(tokenOfLast('account.email-change-notice')))).toBe(204);

        expect(await storedField(user.id, 'email')).toBe(THIEF);
        expect(await storedField(user.id, 'pendingEmail')).toBeUndefined();
    });

    it('allows a second request before a confirm, and dates the run from the first', async () => {
        freezeDate();
        const { user, bearer } = await requested();
        const first = await storedField(user.id, 'emailChangeRequestedAt');

        await api().delete('/account/email-change').set('Authorization', bearer);
        advanceDate(61_000);
        const later = await loginBearer(OWNER);
        expect(await statusOf(requestChange(later, THIEF_AGAIN))).toBe(200);
        expect(await storedField(user.id, 'emailChangeRequestedAt')).toEqual(first);
        expect(await storedField(user.id, 'emailUndoUntil')).toEqual(
            new Date(Date.now() + 7 * DAY)
        );

        advanceDate(7 * DAY + 1);
        const muchLater = await loginBearer(OWNER);
        expect(await statusOf(requestChange(muchLater, THIEF))).toBe(200);
        expect(await storedField(user.id, 'emailChangeRequestedAt')).toEqual(new Date());
    });

    it('closes with the undo, and a new request goes through at once', async () => {
        const { user, undoToken } = await changed();
        expect(await statusOf(undo(undoToken))).toBe(204);

        expect(await storedField(user.id, 'emailUndoUntil')).toBeUndefined();
        expect(await storedField(user.id, 'emailChangeRequestedAt')).toBeUndefined();
        const bearer = await loginBearer(OWNER);
        expect(await statusOf(requestChange(bearer, THIEF_AGAIN))).toBe(200);
    });

    it('still restores when its date passes between the link’s lookup and the write', async () => {
        const { user, undoToken } = await changed();
        const find = accountUserService.findByIdWithCredentials;
        jest.spyOn(accountUserService, 'findByIdWithCredentials').mockImplementationOnce(
            (...args) =>
                find(...args).then(async (found) => {
                    await openUndoWindow(user.id, { until: new Date(Date.now() - 1000) });
                    return found;
                })
        );

        expect(await statusOf(undo(undoToken))).toBe(204);

        expect(await storedField(user.id, 'email')).toBe(OWNER);
    });
});
