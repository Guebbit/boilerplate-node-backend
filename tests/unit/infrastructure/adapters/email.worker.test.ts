/**
 * `email.worker.ts` — the one remaining domainless queue consumer.
 *
 * It answers the same question for the broker every worker in this codebase does, and it has
 * THREE outcomes, not two:
 *
 *   - resolve `true`  → ack — done
 *   - resolve `false` → nack without requeue → the dead-letter queue, permanently
 *   - reject          → nack WITH requeue → tried again when the world is healthier
 *
 * The line between the last two is the one worth guarding, because it is the line between "this
 * email will be sent when SMTP comes back" and "this email is lost". A payload that names no
 * recipient will never become valid, so it is refused; an SMTP timeout says nothing about the job,
 * so it is left to reject and the broker redelivers it.
 *
 * The side effect it exists for — SMTP — is mocked. What is under test is the decision, not the
 * delivery: which payloads are refused before any work starts, and which failures are allowed to
 * escape. PDF generation is tested in `browser/tests/unit/pdf.test.ts` instead.
 */

import { logger } from '@infrastructure/adapters/logger';

jest.mock('@infrastructure/adapters/mailer', () => ({ sendTemplatedEmail: jest.fn() }));

/** Stands in for discarding a spooled attachment; the cases assert how it was called. */
const discardSpooledMock = jest.fn().mockResolvedValue(undefined);

jest.mock('@infrastructure/adapters/mail-spool', () => ({
    discardSpooled: (key: string) => discardSpooledMock(key)
}));

import { sendTemplatedEmail } from '@infrastructure/adapters/mailer';
import { EMAIL_QUEUE } from '@infrastructure/adapters/queue';
import {
    handleEmailJob,
    EMAIL_QUEUE as workerEmailQueue
} from '@infrastructure/adapters/email.worker';
import { asStub } from '@tests/stub';

/** The templated mailer, mocked: the worker is tested, not SMTP. */
const mockedMailer = sendTemplatedEmail as jest.MockedFunction<typeof sendTemplatedEmail>;

beforeEach(() => {
    jest.clearAllMocks();
    discardSpooledMock.mockResolvedValue(undefined);
    jest.spyOn(logger, 'warn').mockImplementation(() => logger);
    jest.spyOn(logger, 'error').mockImplementation(() => logger);
});

afterAll(() => jest.restoreAllMocks());

/**
 * `queue.ts` owns the spelling so that a producer and its consumer cannot drift — a typo on
 * either side is not an error anywhere, it is a message published to a queue nobody drains. The
 * worker re-exports its own so the registry that wires consumer to queue reads one import rather
 * than two, and identity is the assertion.
 */
it('re-exports the email queue unchanged', () => {
    expect(workerEmailQueue).toBe(EMAIL_QUEUE);
});

describe('handleEmailJob', () => {
    const job = asStub<Parameters<typeof handleEmailJob>[0]>({
        request: { to: 'ada@example.com' },
        templateName: 'welcome',
        data: { name: 'Ada' }
    });

    it('sends the job and acks it', async () => {
        mockedMailer.mockResolvedValue(undefined);

        await expect(handleEmailJob(job)).resolves.toBe(true);
        /**
         * The producer resolved the copy before publishing, so the worker forwards `data`
         * untouched — re-resolving it here would render in the worker's language, not the
         * requester's.
         */
        expect(mockedMailer).toHaveBeenCalledWith(job.request, 'welcome', { name: 'Ada' });
    });

    it('defaults absent template data to an empty object rather than passing undefined', async () => {
        mockedMailer.mockResolvedValue(undefined);

        await handleEmailJob({ request: job.request, templateName: 'welcome' });

        expect(mockedMailer).toHaveBeenCalledWith(job.request, 'welcome', {});
    });

    /**
     * Every payload the guard rejects. `Partial` is honest about the broker: an older producer, or
     * a hand-published message, can deliver any of these — and each must be discarded rather than
     * reaching nodemailer with a missing recipient.
     */
    it.each([
        ['no recipient', { request: { to: '' }, templateName: 'welcome' }],
        ['no request at all', { templateName: 'welcome' }],
        ['no template name', { request: { to: 'ada@example.com' } }],
        ['an empty job', {}],
        // `job?.` guards the job itself, not only its fields: a broker can deliver a null body.
        ['a null job', null],
        ['an undefined job', undefined]
    ])('refuses a job with %s, without sending', async (_label, malformed) => {
        await expect(
            handleEmailJob(malformed as Parameters<typeof handleEmailJob>[0])
        ).resolves.toBe(false);
        expect(mockedMailer).not.toHaveBeenCalled();
        expect(logger.warn).toHaveBeenCalled();
    });

    it('logs the template name of a refused job and nothing else of it', async () => {
        await handleEmailJob({
            request: { to: '' },
            templateName: 'welcome',
            data: { name: 'Ada' }
        });

        expect(logger.warn).toHaveBeenCalledWith({
            message: 'Invalid email job payload, discarding.',
            templateName: 'welcome'
        });
    });

    it('lets a failed send reject, so the broker requeues it', async () => {
        const failure = new Error('SMTP refused');
        mockedMailer.mockRejectedValue(failure);

        /**
         * Not `false`. A refused connection, a timeout, greylisting — none of them are facts about
         * this job, and `consumeFromQueue` requeues a rejection for exactly that reason. Answering
         * `false` here dead-letters a password reset because SMTP blinked.
         */
        await expect(handleEmailJob(job)).rejects.toThrow('SMTP refused');
        /**
         * Logged on the way out: the requeue is what saves the email, the log is what makes a job
         * that keeps failing visible instead of a queue that quietly refills.
         */
        expect(logger.error).toHaveBeenCalledWith(expect.objectContaining({ error: failure }));
    });

    /**
     * `sendTemplatedEmail()` itself never discards any more — a retried attempt needs its
     * attachment intact. These pin the two outcomes this worker treats as final, and the one it
     * does not.
     */
    describe('discarding the spooled attachment', () => {
        const withAttachment = asStub<Parameters<typeof handleEmailJob>[0]>({
            request: { to: 'ada@example.com', attachments: [{ filename: 'x.pdf', key: 'a.pdf' }] },
            templateName: 'welcome',
            data: {}
        });

        it('discards it once the send succeeds', async () => {
            mockedMailer.mockResolvedValue(undefined);

            await handleEmailJob(withAttachment);

            expect(discardSpooledMock).toHaveBeenCalledWith('a.pdf');
        });

        it('discards it for a payload refused as permanently invalid', async () => {
            await handleEmailJob({
                request: { to: '', attachments: [{ filename: 'x.pdf', key: 'a.pdf' }] },
                templateName: 'welcome'
            });

            expect(discardSpooledMock).toHaveBeenCalledWith('a.pdf');
        });

        it('leaves it alone when the send fails, so a retry can still resolve it', async () => {
            mockedMailer.mockRejectedValue(new Error('SMTP refused'));

            await expect(handleEmailJob(withAttachment)).rejects.toThrow('SMTP refused');

            expect(discardSpooledMock).not.toHaveBeenCalled();
        });
    });
});
