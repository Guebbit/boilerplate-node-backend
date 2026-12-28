// requires-module: account, users
/**
 * @module
 * Journey: two people sign up and neither confirms the address at once.
 *
 * Both are reminded on day 3 and day 6 and locked on day 7. One uses the newest link on day 20 and
 * signs in again. The other does nothing, is erased 30 days after the lock, and the address can
 * sign up once more.
 *
 * Asserts the chain across the sign-up route, the hourly job, the confirm route and sign-in; the
 * job's own rules are `account`'s tests.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { advanceDate, freezeDate } from '@tests/clock';
import { runJob } from '@tests/drain';
import { mailsTo, useOutboxMail, waitForMail } from '@tests/journey-mail';
import { DAY_MS } from '@domain-primitives/time';
import { PASSPHRASE_PASSWORD } from '@modules/users/tests/factories';

setupTestDb();

beforeEach(() => {
    useOutboxMail();
});

afterEach(() => {
    jest.useRealTimers();
});

/** The one who uses a link late. */
const RETURNING = { email: 'comes.back@example.com', username: 'comesback' };

/** The one who never does. */
const SILENT = { email: 'never.answers@example.com', username: 'neveranswers' };

/** `POST /account/signup`, answering the status. */
const signUp = (who: { email: string; username: string }) =>
    api()
        .post('/account/signup')
        .send({
            ...who,
            password: PASSPHRASE_PASSWORD,
            passwordConfirm: PASSPHRASE_PASSWORD,
            termsAccepted: true
        })
        .then(({ status }) => status);

/** `POST /account/login`, answering the status. */
const signIn = (email: string) =>
    api()
        .post('/account/login')
        .send({ email, password: PASSPHRASE_PASSWORD })
        .then(({ status }) => status);

it('opens the account for who confirms late and erases the one nobody answers', async () => {
    expect(await signUp(RETURNING)).toBe(201);
    expect(await signUp(SILENT)).toBe(201);
    await waitForMail(RETURNING.email, 'account.verify-request');
    await waitForMail(SILENT.email, 'account.verify-request');

    // A minute past each date, so the sign-up's own few milliseconds never matter.
    freezeDate(Date.now() + 60_000);
    const signedUp = Date.now();
    const runOnDay = (days: number): Promise<unknown> => {
        advanceDate(signedUp + days * DAY_MS - Date.now());
        return runJob('reap:unverified-accounts');
    };

    expect(await runOnDay(3)).toMatchObject({ reminded: 2 });
    expect(await runOnDay(6)).toMatchObject({ reminded: 2 });
    expect(mailsTo(RETURNING.email, 'account.unverified-reminder')).toHaveLength(2);
    expect(await runOnDay(7)).toMatchObject({ locked: 2 });
    expect(await signIn(RETURNING.email)).toBe(401);

    advanceDate(13 * DAY_MS);
    const newest = mailsTo(RETURNING.email, 'account.unverified-reminder').at(-1);
    const confirmed = await api()
        .post('/account/email-verification/confirm')
        .send({ token: newest?.token });
    expect(confirmed.status).toBe(204);
    expect(await signIn(RETURNING.email)).toBe(200);

    expect(await runOnDay(38)).toMatchObject({ erased: 1 });
    expect(await signIn(RETURNING.email)).toBe(200);
    expect(await signUp(SILENT)).toBe(201);
});
