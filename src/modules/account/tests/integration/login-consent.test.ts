/**
 * @module
 * Which consent gates the analytics event of a request that carries no session yet (sign-up,
 * login and restore, by link or at sign-in): the account's stored answer, yes or no, and only for
 * an account that never answered, the banner header. Driven through the real routes, with the
 * resolved provider's `capture` spied on.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { setEnvironment } from '@tests/environment';
import {
    resetAnalyticsProvider,
    resolveAnalyticsProvider
} from '@infrastructure/observability/analytics';
import { createUser, PLAIN_PASSWORD, userRepository } from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import { plantToken } from '../factories';

setupTestDb();

/** What the provider was asked to capture. */
let capture: jest.SpyInstance;

beforeEach(() => {
    setEnvironment({ NODE_ANALYTICS_PROVIDER: 'none' });
    setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'true' });
    resetAnalyticsProvider();
    capture = jest.spyOn(resolveAnalyticsProvider(), 'capture');
});

afterEach(() => {
    jest.restoreAllMocks();
    resetAnalyticsProvider();
});

/** Logs in `slug`'s account, with the banner header when one is given. */
const loginWith = async (stored: boolean | undefined, header: 'true' | undefined, slug: string) => {
    const email = `${slug}@example.com`;
    await createUser({
        email,
        username: slug,
        ...(stored === undefined
            ? {}
            : { analyticsConsent: stored, analyticsConsentAt: new Date() })
    });
    const request = api().post('/account/login');
    if (header) void request.set('Analytics-Consent', header);
    const response = await request.send({ email, password: PLAIN_PASSWORD });
    expect(response.status).toBe(200);
};

describe('the login analytics event', () => {
    it('is not sent when the account withdrew consent, though the banner says yes', async () => {
        await loginWith(false, 'true', 'withdrawn');

        expect(capture).not.toHaveBeenCalled();
    });

    it('is sent when the account consented, with no banner header', async () => {
        await loginWith(true, undefined, 'consented');

        expect(capture).toHaveBeenCalledWith(expect.objectContaining({ event: 'user_logged_in' }));
    });

    it('follows the banner header when the account never answered', async () => {
        await loginWith(undefined, 'true', 'banner-yes');
        expect(capture).toHaveBeenCalledTimes(1);

        capture.mockClear();
        await loginWith(undefined, undefined, 'banner-none');
        expect(capture).not.toHaveBeenCalled();
    });
});

/** Posts the sign-up form for `email`, with the analytics box and the banner header when given. */
const postSignUp = (email: string, box: boolean | undefined, header?: 'true') => {
    const request = api().post('/account/signup');
    if (header) void request.set('Analytics-Consent', header);
    return request.send({
        email,
        username: email.split('@', 1)[0],
        password: PLAIN_PASSWORD,
        passwordConfirm: PLAIN_PASSWORD,
        termsAccepted: true,
        ...(box === undefined ? {} : { analyticsConsent: box })
    });
};

/** Signs `slug` up, with the form's analytics box and the banner header when given. */
const signUpWith = async (box: boolean | undefined, header: 'true' | undefined, slug: string) => {
    const email = `${slug}@example.com`;
    const response = await postSignUp(email, box, header);
    expect(response.status).toBe(201);
    return userRepository.findOne({ email });
};

describe('the sign-up analytics event', () => {
    beforeEach(() => {
        setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
    });

    it('is not sent when the box was left unticked, though the banner says yes', async () => {
        const created = await signUpWith(false, 'true', 'box-no');

        expect(created?.analyticsConsent).toBe(false);
        expect(capture).not.toHaveBeenCalled();
    });

    it('is sent when the box was ticked, with no banner header', async () => {
        await signUpWith(true, undefined, 'box-yes');

        expect(capture).toHaveBeenCalledTimes(1);
        expect(capture).toHaveBeenCalledWith(expect.objectContaining({ event: 'user_signed_up' }));
    });

    it('follows the banner header when the form carried no answer', async () => {
        await signUpWith(undefined, 'true', 'banner-yes');
        expect(capture).toHaveBeenCalledTimes(1);

        capture.mockClear();
        await signUpWith(undefined, undefined, 'banner-none');
        expect(capture).not.toHaveBeenCalled();
    });

    it('is not sent for an address already taken, though the box was ticked', async () => {
        await signUpWith(true, undefined, 'taken');
        capture.mockClear();

        const response = await postSignUp('taken@example.com', true);

        expect(response.status).toBe(409);
        expect(capture).not.toHaveBeenCalled();
    });

    it('is not sent for the decoy answer, though the box was ticked', async () => {
        setEnvironment({ NODE_ANTIBOT_EMAIL_POLICY: 'disposable' });

        const response = await postSignUp('decoy@mailinator.com', true);

        expect(response.status).toBe(201);
        // The decoy answers like a real sign-up: only the missing account tells them apart.
        await expect(userRepository.findOne({ email: 'decoy@mailinator.com' })).resolves.toBeNull();
        expect(capture).not.toHaveBeenCalled();
    });
});

/** An account its owner asked to delete a minute ago, holding `stored` as its answer. */
const lockedAccountWith = async (stored: boolean | undefined, slug: string) => {
    const user = await createUser({
        email: `${slug}@example.com`,
        username: slug,
        verifiedAt: new Date(),
        ...(stored === undefined
            ? {}
            : { analyticsConsent: stored, analyticsConsentAt: new Date() })
    });
    const found = await userRepository.findById(user.id);
    await accountUserService.scheduleOwnDeletion(
        new Date(Date.now() - 60_000),
        new Date(Date.now() + 20 * 86_400_000),
        () => Promise.resolve(found!)
    );
    return user;
};

/** Restores `user` by the mailed link, with the banner header when one is given. */
const restoreByLink = async (userId: string, header: 'true' | undefined) => {
    await plantToken(userId, 'account-restore', `link-${userId}`);
    const request = api().post('/account/restore');
    if (header) void request.set('Analytics-Consent', header);
    const response = await request.send({ token: `link-${userId}` });
    expect(response.status).toBe(204);
};

describe('the restore analytics event', () => {
    beforeEach(() => {
        setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
    });

    it('is not sent by a link restore when the account holds a no, though the banner says yes', async () => {
        const user = await lockedAccountWith(false, 'link-no');

        await restoreByLink(user.id, 'true');

        expect(capture).not.toHaveBeenCalled();
    });

    it('is not sent, nor is the login, by a sign-in restore when the account holds a no', async () => {
        const user = await lockedAccountWith(false, 'signin-no');

        const login = await api()
            .post('/account/login')
            .set('Analytics-Consent', 'true')
            .send({ email: user.email, password: PLAIN_PASSWORD });
        const restore = await api()
            .post('/account/login/restore')
            .set('Analytics-Consent', 'true')
            .send({ challenge: login.body.challenge });

        expect(restore.status).toBe(200);
        expect(capture).not.toHaveBeenCalled();
    });

    it('is sent when the account holds a yes, with no banner header', async () => {
        const user = await lockedAccountWith(true, 'link-yes');

        await restoreByLink(user.id, undefined);

        expect(capture).toHaveBeenCalledWith(
            expect.objectContaining({ event: 'account_restored' })
        );
    });

    it('follows the banner header when the account never answered', async () => {
        const user = await lockedAccountWith(undefined, 'link-unasked');

        await restoreByLink(user.id, 'true');

        expect(capture).toHaveBeenCalledWith(
            expect.objectContaining({ event: 'account_restored' })
        );
    });
});
