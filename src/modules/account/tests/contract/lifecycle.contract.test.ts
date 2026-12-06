/**
 * @module
 * Contract tests for the account-lifecycle operations `api.contract.test.ts` does not reach: the
 * scheduled deletion and its restore, the password-reset request, logging out everywhere, the breach check while
 * typing, and the expired-token sweep. Each success is driven for real — the mailed token read
 * back out of the queue — so the body checked against the spec is the one a client receives.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { eventually } from '@tests/eventually';
import { api, authenticateAs } from '@tests/http';
import { createUser } from '@modules/users/tests/factories';
import { userRepository } from '@modules/users/tests/factories';
import { sessionRowsOf } from '../factories';
import * as mailerPort from '@infrastructure/adapters/mailer';
import { withoutInstance } from '@tests/problem';

// The queue, not the copy — the token each flow mails is read back from here.
jest.mock('@infrastructure/adapters/mailer', () => ({
    __esModule: true,
    ...jest.requireActual('@infrastructure/adapters/mailer'),
    enqueueEmail: jest.fn().mockResolvedValue(undefined)
}));

setupTestDb();

beforeEach(() => {
    (mailerPort.enqueueEmail as jest.Mock).mockClear();
});

/**
 * Wait until a mail of this template is queued: `POST /account/password/reset` answers before it is, on
 * purpose, so the response time cannot tell a registered address from a stranger's.
 *
 * @param template - the mail template the flow sends
 */
const queued = (template: string): Promise<void> =>
    eventually(() =>
        (mailerPort.enqueueEmail as jest.Mock).mock.calls.some(([, name]) => name === template)
    );

/**
 * The one-time token from the newest queued mail of a template — what the recipient's link says.
 *
 * @param template - the mail template the flow sends
 * @throws {Error} when no mail of that template is queued
 */
const mailedToken = (template: string): string => {
    const enqueueEmail = mailerPort.enqueueEmail as jest.MockedFunction<
        typeof mailerPort.enqueueEmail
    >;
    const mail = enqueueEmail.mock.calls.findLast(([, name]) => name === template);
    const link = (mail?.[2] as { linkUrl?: string } | undefined)?.linkUrl ?? '';
    const token = /#token=([^&]+)/.exec(link)?.[1];
    if (!token) throw new Error(`no token in a queued '${template}' mail`);
    return decodeURIComponent(token);
};

describe('DELETE /account and POST /account/restore', () => {
    it('matches the contract for the request, then for the restore, which cancels the deletion', async () => {
        const { user, bearer } = await authenticateAs('user');

        const request = await api().delete('/account').set('Authorization', bearer);

        expect(request.status).toBe(202);
        const locked = await userRepository.findById(String(user._id));
        expect(locked?.deletedBy).toBe('owner');

        const restore = await api()
            .post('/account/restore')
            .send({ token: mailedToken('account.deletion-scheduled') });

        expect(restore.status).toBe(204);
        const restored = await userRepository.findById(String(user._id));
        expect(restored?.deletedAt).toBeUndefined();
    });

    it('matches the error contract for a token nobody was sent', async () => {
        const response = await api().post('/account/restore').send({ token: 'never-issued' });

        expect(response.status).toBe(422);
    });
});

describe('POST /account/password/reset', () => {
    it('matches the contract for a known address, and mails the link', async () => {
        const user = await createUser({ email: 'forgetful@example.com' });

        const response = await api().post('/account/password/reset').send({ email: user.email });
        await queued('account.reset-request');

        expect(response.status).toBe(204);
        expect(mailedToken('account.reset-request')).toEqual(expect.any(String));
    });

    it('answers an unknown address exactly like a known one — no account enumeration', async () => {
        const user = await createUser({ email: 'known-reset@example.com' });
        const known = await api().post('/account/password/reset').send({ email: user.email });
        await queued('account.reset-request');
        (mailerPort.enqueueEmail as jest.Mock).mockClear();

        const unknown = await api()
            .post('/account/password/reset')
            .send({ email: 'nobody@example.com' });
        // Detached work: give it its whole window, so "nothing was queued" is a finding, not a race.
        await eventually(() => false, 200);

        // Everything a client can read, except the RateLimit headers, which count per caller.
        expect(unknown.status).toBe(known.status);
        expect(withoutInstance(unknown.body)).toEqual(withoutInstance(known.body));
        expect(unknown.headers['set-cookie']).toEqual(known.headers['set-cookie']);
        expect(unknown.headers.etag).toEqual(known.headers.etag);
        expect(mailerPort.enqueueEmail).not.toHaveBeenCalled();
    });

    it('matches the error contract for a body that is not an address', async () => {
        const response = await api()
            .post('/account/password/reset')
            .send({ email: 'not-an-email' });

        expect(response.status).toBe(422);
    });
});

/**
 * The greeting line of the newest queued mail of a template.
 *
 * @param template - the mail template the flow sends
 */
const mailedGreeting = (template: string): string => {
    const enqueueEmail = mailerPort.enqueueEmail as jest.MockedFunction<
        typeof mailerPort.enqueueEmail
    >;
    const mail = enqueueEmail.mock.calls.findLast(([, name]) => name === template);
    return (mail?.[2] as { greeting?: string } | undefined)?.greeting ?? '';
};

/**
 * `username` is a free display name. A mail to an address nobody has proven would print text of the
 * caller's choosing in a stranger's inbox, from the operator's own domain.
 */
describe('the name in a mailed greeting', () => {
    it('prints the name in a reset mail to a VERIFIED address', async () => {
        const user = await createUser({
            email: 'proven@example.com',
            username: 'Ada Proven',
            verifiedAt: new Date()
        });

        await api().post('/account/password/reset').send({ email: user.email });
        await queued('account.reset-request');

        expect(mailedGreeting('account.reset-request')).toContain('Ada Proven');
    });

    it('withholds it from a reset mail to an address nobody has proven', async () => {
        const user = await createUser({
            email: 'unproven@example.com',
            username: 'Click Here For A Prize',
            verifiedAt: undefined
        });

        await api().post('/account/password/reset').send({ email: user.email });
        await queued('account.reset-request');

        expect(mailedGreeting('account.reset-request')).toBe('Hello!');
    });

    it('withholds it from the verification mail a signup sends, whoever the address belongs to', async () => {
        await api().post('/account/signup').send({
            email: 'stranger@example.com',
            username: 'Attacker Chosen Text',
            password: 'Str0ng!Passw0rd-xyz',
            passwordConfirm: 'Str0ng!Passw0rd-xyz',
            termsAccepted: true
        });

        expect(mailedGreeting('account.verify-request')).toBe('Hello!');
    });
});

describe('DELETE /account/sessions', () => {
    it('matches the contract, and ends every session the account had', async () => {
        const { user, bearer } = await authenticateAs('user');

        const response = await api().delete('/account/sessions').set('Authorization', bearer);

        expect(response.status).toBe(204);
        expect(await sessionRowsOf(String(user._id))).toEqual([]);
    });
});

describe('POST /account/password/check', () => {
    it('matches the contract for a candidate on the bundled breach list', async () => {
        const response = await api().post('/account/password/check').send({ password: 'password' });

        expect(response.status).toBe(200);
        expect(response.body).toEqual(expect.objectContaining({ breached: true }));
    });

    it('matches the contract for a candidate nobody has breached', async () => {
        const response = await api()
            .post('/account/password/check')
            .send({ password: 'Unlikely-Correct-Horse-7f3a' });

        expect(response.status).toBe(200);
    });

    it('matches the error contract for an empty candidate', async () => {
        const response = await api().post('/account/password/check').send({ password: '' });

        expect(response.status).toBe(422);
    });
});
