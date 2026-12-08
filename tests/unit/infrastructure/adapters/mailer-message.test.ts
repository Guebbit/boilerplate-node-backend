/**
 * The message `sendTemplatedEmail()` builds, in `src/infrastructure/adapters/mailer.ts`: named
 * fields only, so a job cannot add what the sender never meant to allow. Driven end to end
 * through `sendTemplatedEmail()` with the SMTP send mocked.
 */

/** Stands in for the SMTP send; the cases assert how it was called. */
const sendMailMock = jest.fn().mockResolvedValue({ messageId: 'smtp-1' });

jest.mock('nodemailer', () => ({
    createTransport: () => ({ sendMail: sendMailMock })
}));

import { sendTemplatedEmail } from '@infrastructure/adapters/mailer';
import { FIXTURE_TEMPLATE, registerFixtureMail } from '@tests/fixture-mail';

/** This tier ships no mail template: the fixture one stands in for it. */
registerFixtureMail();

/** The copy `fixture.notice.ejs` needs — irrelevant to what this file asserts on. */
const DATA = {
    locale: 'en',
    pageMetaTitle: '',
    greeting: '',
    body: '',
    providers: '',
    advice: '',
    lines: [],
    total: '',
    linkLabel: '',
    linkUrl: '',
    footer: ''
};

beforeEach(() => {
    jest.clearAllMocks();
    sendMailMock.mockResolvedValue({ messageId: 'smtp-1' });
});

describe('sendTemplatedEmail — the message it builds', () => {
    it('builds the message from named fields, so a forged job cannot set from, cc or headers', async () => {
        /**
         * A job the schema let through with keys it does not name — held in a variable, so the
         * extra keys are not an excess-property error.
         */
        const forged = {
            to: 'ada@example.com',
            subject: 'Hello',
            from: 'attacker@example.com',
            cc: 'victim@example.com',
            bcc: 'victim@example.com',
            headers: { 'x-forged': '1' },
            envelope: { from: 'a@b.c', to: 'd@e.f' }
        };

        await sendTemplatedEmail(forged, FIXTURE_TEMPLATE, DATA);

        const [sent] = sendMailMock.mock.calls[0] as [Record<string, unknown>];
        expect(sent.from).not.toBe('attacker@example.com');
        expect(sent).toMatchObject({ to: 'ada@example.com', subject: 'Hello' });
        for (const key of ['cc', 'bcc', 'headers', 'envelope'])
            expect(sent).not.toHaveProperty(key);
    });

    it('passes a Reply-To through as the replyTo header, and falls back to the support address when the request has none', async () => {
        await sendTemplatedEmail(
            { to: 'desk@example.com', replyTo: 'ada@example.com' },
            FIXTURE_TEMPLATE,
            DATA
        );
        await sendTemplatedEmail({ to: 'desk@example.com' }, FIXTURE_TEMPLATE, DATA);

        const [withReply] = sendMailMock.mock.calls[0] as [Record<string, unknown>];
        const [withoutReply] = sendMailMock.mock.calls[1] as [Record<string, unknown>];
        expect(withReply.replyTo).toBe('ada@example.com');
        expect(withoutReply.replyTo).toBe(process.env.NODE_SUPPORT_EMAIL);
    });

    it('sets the thread headers a producer names, and none it does not', async () => {
        await sendTemplatedEmail(
            { to: 'desk@example.com', messageId: '<a@example.com>', inReplyTo: '<b@example.com>' },
            FIXTURE_TEMPLATE,
            DATA
        );
        await sendTemplatedEmail({ to: 'desk@example.com' }, FIXTURE_TEMPLATE, DATA);

        const [threaded] = sendMailMock.mock.calls[0] as [Record<string, unknown>];
        const [plain] = sendMailMock.mock.calls[1] as [Record<string, unknown>];
        expect(threaded).toMatchObject({
            messageId: '<a@example.com>',
            inReplyTo: '<b@example.com>',
            references: '<b@example.com>'
        });
        expect(plain).not.toHaveProperty('messageId');
        expect(plain).not.toHaveProperty('inReplyTo');
    });

    it('carries no attachments key at all when the request names none', async () => {
        await sendTemplatedEmail({ to: 'ada@example.com' }, FIXTURE_TEMPLATE, DATA);

        const [sent] = sendMailMock.mock.calls[0] as [{ attachments?: unknown }];
        expect(sent).not.toHaveProperty('attachments');
    });

    it('sends a job an older release queued with an attachment, without the file', async () => {
        /**
         * A job the previous release queued, still holding `attachments`: held in a variable, so
         * the key the contract no longer names is not an excess-property error. A guard: it is
         * green only while the named-field build leaves the key behind.
         */
        const older = {
            to: 'ada@example.com',
            attachments: [{ filename: 'a.pdf', key: 'k' }]
        };

        await sendTemplatedEmail(older, FIXTURE_TEMPLATE, DATA);

        const [sent] = sendMailMock.mock.calls[0] as [Record<string, unknown>];
        expect(sent).not.toHaveProperty('attachments');
    });
});
