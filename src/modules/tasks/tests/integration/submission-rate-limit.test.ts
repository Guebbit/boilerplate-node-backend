import express from 'express';
import supertest from 'supertest';
import { withReloadedRateLimits } from '@tests/rate-limit-harness';

/**
 * `submissionLimiter` — the budget for `POST /tasks` — spends on a SUCCESSFUL request,
 * the opposite of `credentialLimiters`' `skipSuccessfulRequests`. The regression it guards:
 * mounting `credentialLimiters` on `POST /tasks` would count zero of the requests that matter,
 * because every abusive contact-form submission gets a `201`.
 *
 * Lives here rather than in the unit suite because it sends a real request through
 * `express-rate-limit`'s middleware — `src/modules/tasks/tests/unit/rate-limits.test.ts`
 * covers the pure-configuration properties (the default, and its relation to the global budget).
 *
 * Not built against `@tests/rate-limit-harness`'s `appAnswering`: the third case below asserts
 * the log line names the real path, `POST /tasks`, which that harness's fixed `/route` cannot
 * stand in for.
 */

/** Reloads `submissionLimiter` with `NODE_SUBMISSION_RATE_LIMIT_MAX` set to `limit`. */
const submissionLimiterWithBudget = (limit: number) =>
    withReloadedRateLimits(
        () => import('@modules/tasks/rate-limits'),
        { NODE_SUBMISSION_RATE_LIMIT_MAX: String(limit) },
        (module) => module.submissionLimiter
    );

describe('submissionLimiter', () => {
    it('spends the budget on a SUCCESSFUL request, unlike the credential budgets', async () => {
        const submissionLimiter = await submissionLimiterWithBudget(3);

        const limited = express();
        limited.post('/tasks', submissionLimiter, (_request, response) => {
            response.status(201).json({ success: true });
        });

        const statuses: number[] = [];
        for (let index = 0; index < 5; index++) {
            const response = await supertest(limited).post('/tasks');
            statuses.push(response.status);
        }

        expect(statuses.slice(0, 3)).toEqual([201, 201, 201]);
        expect(statuses.slice(3)).toEqual([429, 429]);
    });

    it('also spends the budget on a FAILED request — every request counts, not just successes', async () => {
        const submissionLimiter = await submissionLimiterWithBudget(3);

        const limited = express();
        limited.post('/tasks', submissionLimiter, (_request, response) => {
            response.status(422).json({ success: false });
        });

        const statuses: number[] = [];
        for (let index = 0; index < 5; index++) {
            const response = await supertest(limited).post('/tasks');
            statuses.push(response.status);
        }

        expect(statuses.slice(0, 3)).toEqual([422, 422, 422]);
        expect(statuses.slice(3)).toEqual([429, 429]);
    });

    /**
     * A refusal has to leave a trace of its own. `installSecurity` mounts the limiters before
     * `installRequestContext` mounts the request logger, so a 429 never reaches the logger that
     * records every other status — and the global brake emits no audit event either, by design.
     * Without this line a rate-limited run looks, in the log, exactly like a run that was never
     * made.
     */
    it('logs every refusal, since nothing downstream will', async () => {
        const { submissionLimiter, logger } = await withReloadedRateLimits(
            async () => ({
                limits: await import('@modules/tasks/rate-limits'),
                // The copy the limiter itself writes its refusal to.
                loggerModule: await import('@infrastructure/adapters/logger')
            }),
            { NODE_SUBMISSION_RATE_LIMIT_MAX: '1' },
            ({ limits, loggerModule }) => ({
                submissionLimiter: limits.submissionLimiter,
                logger: loggerModule.logger
            })
        );
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);

        const limited = express();
        limited.post('/tasks', submissionLimiter, (_request, response) => {
            response.status(201).json({ success: true });
        });

        await supertest(limited).post('/tasks');
        expect(warn).not.toHaveBeenCalled();

        await supertest(limited).post('/tasks');

        expect(warn).toHaveBeenCalledWith(
            expect.stringContaining('POST /tasks'),
            expect.objectContaining({ method: 'POST', route: '/tasks', statusCode: 429 })
        );

        warn.mockRestore();
    });
});
