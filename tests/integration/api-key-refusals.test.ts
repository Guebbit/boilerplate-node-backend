/**
 * @module
 * What an api key over its own limit leaves behind: every refusal is a 429, a log line and a
 * count, but only the FIRST refusal of a key in a window is a stored audit row — a key that keeps
 * hammering must not turn each request into a database write.
 *
 * A flow over the api-keys, audit-logs and rate-limit pieces, so it is the system's. The limiter
 * runs behind a stand-in that resolves a real key with the real `resolveCredential`, as
 * `src/modules/api-keys/tests/integration/global-limit-refund.test.ts` does.
 * That the real `getAuth` hands a resolved key to this limiter is shown over the real app in
 * `tests/cross-cutting/api-key-authentication.test.ts`
 * ("counts against the key's own request budget").
 * @see docs/understand/security.md#the-rate-limit-budgets
 */

import type { RequestHandler } from 'express';
import supertest from 'supertest';
import { eventually } from '@tests/eventually';
import { credentialHolding } from '@tests/credentials';
import { appAnswering, statusOf, withReloadedRateLimits } from '@tests/rate-limit-harness';
import { setupTestDb } from '@tests/setup-test-db';
import { resolveCredential } from '@kernel/authentication';
import apiKeysModule from '@modules/api-keys/module';
import { auditLogModel } from '@modules/audit-logs/model';
import { auditLogService } from '@modules/audit-logs/service';
import { userRepository } from '@modules/users/tests/factories';

setupTestDb();

// Installs the credential resolver, as a real boot does once the module is enabled.
apiKeysModule.onRegistered?.();

/**
 * The api-key limiter with a budget of two, and the observability it writes to, all from ONE
 * freshly loaded registry: the counter, the audit lines and the audit sink belong to that copy, so
 * this file's own imports of them see nothing. The sink is this file's own `auditLogService.record`,
 * so a stored row lands in the real collection.
 */
const withTwoPerWindow = () =>
    withReloadedRateLimits(
        async () => ({
            limiter: await import('@infrastructure/http/middlewares/rate-limit'),
            audit: await import('@infrastructure/observability/audit'),
            metrics: await import('@infrastructure/observability/metrics-rate-limit'),
            logger: await import('@infrastructure/adapters/logger')
        }),
        { NODE_API_KEY_RATE_LIMIT_MAX: '2' },
        (loaded) => {
            loaded.audit.registerAuditSink(auditLogService.record);
            return {
                apiKeyLimiter: loaded.limiter.apiKeyLimiter,
                refusalsTotal: loaded.metrics.rateLimitRefusalsTotal,
                auditLogger: loaded.logger.auditLogger
            };
        }
    );

/** Stands in for `getAuth`'s credential branch: the real resolver, then the limiter. */
const resolveKey =
    (apiKeyLimiter: RequestHandler): RequestHandler =>
    (request, response, next) => {
        const token = request.header('authorization')?.replace('Bearer ', '') ?? '';
        resolveCredential('api_key', token)
            .then((resolution) => {
                if (!('ok' in resolution)) {
                    next();
                    return;
                }
                request.credentialId = resolution.ok.credentialId;
                request.credentialKind = resolution.ok.kind;
                apiKeyLimiter(request, response, next);
            })
            .catch(next);
    };

/** The stored `security.rate_limit_hit` rows naming this credential. */
const rowsOf = (credentialId: string) =>
    auditLogModel
        .countDocuments({ action: 'security.rate_limit_hit', actorCredentialId: credentialId })
        .exec();

/**
 * The credential id the audit trail names a key by.
 * @throws {Error} when the secret does not resolve
 */
const idOf = (secret: string) =>
    resolveCredential('api_key', secret).then((resolution) => {
        if (!('ok' in resolution)) throw new Error('the test key did not resolve');
        return resolution.ok.credentialId;
    });

describe('an api key over its own limit', () => {
    it('stores one audit row per key and window, and logs and counts every refusal', async () => {
        const { apiKeyLimiter, refusalsTotal, auditLogger } = await withTwoPerWindow();
        const logged = jest.spyOn(auditLogger, 'log');
        const app = appAnswering(200, true, resolveKey(apiKeyLimiter));
        const call = (secret: string) =>
            supertest(app)
                .post('/route')
                .set('X-Forwarded-For', '203.0.113.5')
                .set('Authorization', `Bearer ${secret}`);
        const refusalsCounted = () =>
            refusalsTotal
                .get()
                .then(
                    (metric) =>
                        metric.values.find((value) => value.labels.budget === 'api-key')?.value ?? 0
                );
        const first = await credentialHolding(['readAll:Locale']);
        // The helper's minter has a fixed email and username: move it aside for the second one.
        await userRepository.updateMany(
            {},
            { $set: { email: 'first@keys.test', username: 'first-minter' } }
        );
        const second = await credentialHolding(['readAll:Locale']);
        const [firstId, secondId] = [await idOf(first), await idOf(second)];
        const before = await refusalsCounted();

        // Two pass, four are refused: the third request is the key's first refusal.
        const statuses: number[] = [];
        for (let attempt = 0; attempt < 6; attempt += 1) statuses.push(await statusOf(call(first)));

        expect(statuses).toEqual([200, 200, 429, 429, 429, 429]);
        expect(await refusalsCounted()).toBe(before + 4);
        expect(
            logged.mock.calls.filter(([, action]) => action === 'security.rate_limit_hit')
        ).toHaveLength(4);

        // The second key has its own window, so its own first refusal. Absence cannot be polled
        // for, so the rows are counted once the second key's row has landed.
        await eventually(() => rowsOf(firstId).then((rows) => rows >= 1));
        for (let attempt = 0; attempt < 4; attempt += 1) await statusOf(call(second));
        await eventually(() => rowsOf(secondId).then((rows) => rows >= 1));

        expect([await rowsOf(firstId), await rowsOf(secondId)]).toEqual([1, 1]);
    });
});
