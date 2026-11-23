// requires-module: account
/**
 * `resolveAttachments()`'s attachment handling, in `src/infrastructure/adapters/mailer.ts` —
 * resolving `request.attachments`' `{ filename, key }` off the mail spool into nodemailer's own
 * `{ filename, path }`, driven end to end through `sendTemplatedEmail()`. `sendTemplatedEmail()`
 * never discards the spooled file itself — see `mailer-dispatch.test.ts`'s `sendInline` cases and
 * `email.worker.test.ts` for the two callers who actually know a job is finished with it.
 * `mailer-dispatch.test.ts` covers `enqueueEmail`'s queue/inline routing with no attachments in
 * play; this is the one file that drives real spool files end to end for the resolving half.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileExists } from '@tests/file-sandbox';

/** Stands in for the SMTP send; the cases assert how it was called. */
const sendMailMock = jest.fn().mockResolvedValue({ messageId: 'smtp-1' });

jest.mock('nodemailer', () => ({
    createTransport: () => ({ sendMail: sendMailMock })
}));

import { sendTemplatedEmail } from '@infrastructure/adapters/mailer';
import { spoolAttachment } from '@infrastructure/adapters/mail-spool';
import { setEnvironment } from '@tests/environment';

/** The copy `account.reset-confirm.ejs` needs — irrelevant to what this file asserts on. */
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

/** Temp directory the mail spool writes to; removed after each case. */
let spoolRoot: string;

beforeEach(async () => {
    jest.clearAllMocks();
    sendMailMock.mockResolvedValue({ messageId: 'smtp-1' });
    spoolRoot = await mkdtemp(path.join(tmpdir(), 'mailer-attachments-test-'));
    setEnvironment({ NODE_MAIL_SPOOL_PATH: spoolRoot });
});

afterEach(async () => {
    await rm(spoolRoot, { recursive: true, force: true });
});

describe('resolveAttachments — resolving attachments', () => {
    it('hands nodemailer the file bytes, never a path or the spool key', async () => {
        const key = await spoolAttachment(Buffer.from('pdf-bytes'), 'pdf');

        await sendTemplatedEmail(
            { to: 'ada@example.com', attachments: [{ filename: 'invoice-2026-000041.pdf', key }] },
            'account.reset-confirm',
            DATA
        );

        const [sent] = sendMailMock.mock.calls[0] as [{ attachments?: unknown }];
        expect(sent.attachments).toEqual([
            { filename: 'invoice-2026-000041.pdf', content: Buffer.from('pdf-bytes') }
        ]);
    });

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

        await sendTemplatedEmail(forged, 'account.reset-confirm', DATA);

        const [sent] = sendMailMock.mock.calls[0] as [Record<string, unknown>];
        expect(sent.from).not.toBe('attacker@example.com');
        expect(sent).toMatchObject({ to: 'ada@example.com', subject: 'Hello' });
        for (const key of ['cc', 'bcc', 'headers', 'envelope'])
            expect(sent).not.toHaveProperty(key);
    });

    it('passes a Reply-To through as the replyTo header, and falls back to the support address when the request has none', async () => {
        await sendTemplatedEmail(
            { to: 'desk@example.com', replyTo: 'ada@example.com' },
            'account.reset-confirm',
            DATA
        );
        await sendTemplatedEmail({ to: 'desk@example.com' }, 'account.reset-confirm', DATA);

        const [withReply] = sendMailMock.mock.calls[0] as [Record<string, unknown>];
        const [withoutReply] = sendMailMock.mock.calls[1] as [Record<string, unknown>];
        expect(withReply.replyTo).toBe('ada@example.com');
        expect(withoutReply.replyTo).toBe(process.env.NODE_SUPPORT_EMAIL);
    });

    it('sets the thread headers a producer names, and none it does not', async () => {
        await sendTemplatedEmail(
            { to: 'desk@example.com', messageId: '<a@example.com>', inReplyTo: '<b@example.com>' },
            'account.reset-confirm',
            DATA
        );
        await sendTemplatedEmail({ to: 'desk@example.com' }, 'account.reset-confirm', DATA);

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
        await sendTemplatedEmail({ to: 'ada@example.com' }, 'account.reset-confirm', DATA);

        const [sent] = sendMailMock.mock.calls[0] as [{ attachments?: unknown }];
        expect(sent).not.toHaveProperty('attachments');
    });

    it('drops an unresolvable key rather than handing nodemailer a broken path', async () => {
        await sendTemplatedEmail(
            {
                to: 'ada@example.com',
                attachments: [{ filename: 'x.pdf', key: '../../etc/passwd' }]
            },
            'account.reset-confirm',
            DATA
        );

        const [sent] = sendMailMock.mock.calls[0] as [{ attachments?: unknown }];
        expect(sent).not.toHaveProperty('attachments');
    });
});

describe('sendTemplatedEmail — never discards its own attachment', () => {
    it('leaves the spooled file on disk once the send has settled, success or failure', async () => {
        /**
         * Guards against a retried job's second attempt resolving a key the first attempt
         * already deleted, and sending without the attachment. `sendTemplatedEmail()` may be one
         * attempt of several behind a queue's retry chain, so only a caller who knows the job is
         * FINISHED may discard — see `mailer-dispatch.test.ts` and `email.worker.test.ts`.
         */
        const key = await spoolAttachment(Buffer.from('pdf-bytes'), 'pdf');

        await sendTemplatedEmail(
            { to: 'ada@example.com', attachments: [{ filename: 'x.pdf', key }] },
            'account.reset-confirm',
            DATA
        );

        await expect(fileExists(path.join(spoolRoot, key))).resolves.toBe(true);
    });
});
