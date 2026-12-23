/**
 * The per-RECIPIENT mail budget, through every door that can point mail at a stranger: the two
 * routes whose body names the address (signup, reset), and the three services that chose the
 * recipient themselves (verification resend, pending-email resend, email change).
 *
 * The budget bounds the VICTIM of a mail bomb, which no budget on the caller does. Its key is the
 * canonical mailbox, so the cases that matter send `+tag` and Gmail-dot variants of one inbox.
 */

import express from 'express';
import type { RequestHandler } from 'express';
import supertest from 'supertest';
import { setupTestDb } from '@tests/setup-test-db';
import { withEnvironmentOverrides } from '@tests/environment';
import { sessionCallerContext, testCallerContext } from '@tests/callers';
import { asReject } from '@tests/response';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { accountService } from '@modules/account/services';
import { rateLimitRefusalsTotal } from '@infrastructure/observability/metrics-rate-limit';

setupTestDb();

/** Reads `rate_limit_refusals_total` for the mailbox budget. */
const refusals = () =>
    rateLimitRefusalsTotal
        .get()
        .then(
            (metric) =>
                metric.values.find((value) => value.labels.budget === 'mail-recipient')?.value ?? 0
        );

/** Run `body` with a mailbox budget of `limit` a day. */
const withBudget = (limit: number, body: () => Promise<void>) =>
    withEnvironmentOverrides({ NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX: String(limit) }, body);

/** A route behind the body-address limiter, answering 200 when the request gets through. */
const routeBehindLimiter = async () => {
    // Fresh module: the store a budget counts in lives in module state.
    let mailRecipientLimiter: RequestHandler | undefined;
    await jest.isolateModulesAsync(async () => {
        ({ mailRecipientLimiter } = await import('@modules/account/mail-budget'));
    });
    const app = express();
    app.use(express.json());
    // Assigned inside the callback above, which `isolateModulesAsync` has awaited by now.
    app.post('/mail', mailRecipientLimiter!, (_request, response) => {
        response.status(200).json({});
    });
    return app;
};

/** The status of one request naming `email`. */
const post = (app: express.Express, body: unknown): Promise<number> =>
    supertest(app)
        .post('/mail')
        .send(body as object)
        .then((response) => response.status);

describe('the route door — signup and reset', () => {
    it('refuses the mail once one mailbox has spent its day', () =>
        withBudget(2, async () => {
            const app = await routeBehindLimiter();

            const statuses = [
                await post(app, { email: 'victim@example.com' }),
                await post(app, { email: 'victim@example.com' }),
                await post(app, { email: 'victim@example.com' })
            ];

            expect(statuses).toEqual([200, 200, 429]);
        }));

    /**
     * The attack this exists for: every `+tag` looked like a new address, so a per-address budget
     * never filled.
     */
    it('counts every +tag and casing of one mailbox as the same inbox', () =>
        withBudget(2, async () => {
            const app = await routeBehindLimiter();

            const statuses = [
                await post(app, { email: 'victim+1@example.com' }),
                await post(app, { email: 'VICTIM+2@Example.com' }),
                await post(app, { email: 'victim+3@example.com' })
            ];

            expect(statuses).toEqual([200, 200, 429]);
        }));

    it('counts Gmail dot variants as one inbox, and no other provider’s', () =>
        withBudget(1, async () => {
            const app = await routeBehindLimiter();

            expect(await post(app, { email: 'v.i.c.tim@gmail.com' })).toBe(200);
            expect(await post(app, { email: 'victim@gmail.com' })).toBe(429);

            expect(await post(app, { email: 'v.ictim@example.com' })).toBe(200);
            expect(await post(app, { email: 'victim@example.com' })).toBe(200);
        }));

    it('leaves another mailbox untouched, and answers with Retry-After', () =>
        withBudget(1, async () => {
            const app = await routeBehindLimiter();
            await post(app, { email: 'victim@example.com' });

            const refused = await supertest(app)
                .post('/mail')
                .send({ email: 'victim@example.com' });
            const other = await post(app, { email: 'bystander@example.com' });

            expect(refused.status).toBe(429);
            expect(Number(refused.headers['retry-after'])).toBeGreaterThanOrEqual(1);
            expect(refused.body.errors[0].code).toBe('RATE_LIMITED');
            // One wait, three places: the header, the body, and the budget's own RateLimit item.
            expect(refused.body.errors[0].details).toEqual({
                policy: 'mail-recipient',
                retryAfter: Number(refused.headers['retry-after'])
            });
            expect(refused.headers.ratelimit).toBe(
                `"mail-recipient";r=0;t=${refused.headers['retry-after']}`
            );
            expect(refused.headers['ratelimit-policy']).toBeUndefined();
            expect(other).toBe(200);
        }));

    it('names no mailbox budget on a request that was allowed', () =>
        withBudget(5, async () => {
            const app = await routeBehindLimiter();

            const allowed = await supertest(app).post('/mail').send({ email: 'ok@example.com' });

            expect(allowed.status).toBe(200);
            expect(allowed.headers.ratelimit).toBeUndefined();
        }));

    it('lets a body naming no address through, for validation to answer', () =>
        withBudget(1, async () => {
            const app = await routeBehindLimiter();

            expect(await post(app, {})).toBe(200);
            expect(await post(app, { email: 5 })).toBe(200);
        }));
});

describe('the service doors — the recipient is chosen by the server', () => {
    it('charges the verification resend to the account’s own mailbox', () =>
        withBudget(1, async () => {
            const first = await createUser({ email: 'resend+a@example.com' });
            const second = await createUser({ email: 'resend+b@example.com' });

            const sent = await accountService.requestEmailVerificationFor(
                first.id,
                testCallerContext
            );
            const refused = await accountService.requestEmailVerificationFor(
                second.id,
                testCallerContext
            );

            expect(sent.success).toBe(true);
            expect(asReject(refused).status).toBe(429);
            expect(asReject(refused).errors[0].code).toBe('RATE_LIMITED');
            // The same body as the route-side door: the wait, and the budget that refused.
            expect(asReject(refused).errors[0].details).toEqual({
                policy: 'mail-recipient',
                retryAfter: expect.any(Number)
            });
            expect(asReject(refused).errors[0].details?.retryAfter).toBeGreaterThanOrEqual(1);
        }));

    it('counts a refusal the service answers, as a limiter would', () =>
        withBudget(1, async () => {
            const first = await createUser({ email: 'count+a@example.com' });
            const second = await createUser({ email: 'count+b@example.com' });
            await accountService.requestEmailVerificationFor(first.id, testCallerContext);
            const before = await refusals();

            await accountService.requestEmailVerificationFor(second.id, testCallerContext);

            expect(await refusals()).toBe(before + 1);
        }));

    it('charges the pending-email resend to the pending mailbox', () =>
        withBudget(2, async () => {
            const first = await createUser({ email: 'one@example.com', verifiedAt: new Date() });
            const second = await createUser({ email: 'two@example.com', verifiedAt: new Date() });
            // Each change request spends one mail to the victim mailbox; the resend would be the third.
            await accountService.requestEmailChange(
                first.id,
                'pending+1@example.com',
                sessionCallerContext
            );
            await accountService.requestEmailChange(
                second.id,
                'pending+2@example.com',
                sessionCallerContext
            );

            const refused = await accountService.resendPendingEmailVerificationFor(
                first.id,
                testCallerContext
            );

            expect(asReject(refused).status).toBe(429);
        }));

    it('refuses an email change to a mailbox that has spent its day, and saves nothing', () =>
        withBudget(1, async () => {
            const first = await createUser({ email: 'one@example.com', verifiedAt: new Date() });
            const second = await createUser({ email: 'two@example.com', verifiedAt: new Date() });
            await accountService.requestEmailChange(
                first.id,
                'change+1@example.com',
                sessionCallerContext
            );

            const refused = await accountService.requestEmailChange(
                second.id,
                'change+2@example.com',
                sessionCallerContext
            );

            expect(asReject(refused).status).toBe(429);
            const stored = await userRepository.findByIdWithCredentials(second.id);
            expect(stored?.pendingEmail).toBeUndefined();
        }));

    it('answers the current or the already-pending address with its own 409, not a 429 from the budget', () =>
        withBudget(1, async () => {
            const user = await createUser({ email: 'one@example.com', verifiedAt: new Date() });
            await accountService.requestEmailChange(
                user.id,
                'noop@example.com',
                sessionCallerContext
            );

            const again = await accountService.requestEmailChange(
                user.id,
                'noop@example.com',
                sessionCallerContext
            );
            const current = await accountService.requestEmailChange(
                user.id,
                'one@example.com',
                sessionCallerContext
            );

            expect(asReject(again).status).toBe(409);
            expect(asReject(current).status).toBe(409);
        }));
});
