/**
 * `src/infrastructure/http/middlewares/rate-limit.ts` — the budgets no one module owns (the
 * global brake, the api-key budget, the upload budget). A module's own budgets are pinned in
 * that module's own rate-limits test; the relationships BETWEEN a module's budget and this
 * file's global one — "stays a small fraction of the browsing budget" — are cross-cutting and
 * live in `tests/cross-cutting/rate-limit-budgets.test.ts`. The metrics scrape guard,
 * `isMetricsScraper`, lives in `src/modules/observability` — it guards one module's own route,
 * not a shared budget — and is pinned in that module's own `tests/unit/metrics-scraper.test.ts`.
 */
import { createHash } from 'node:crypto';
import { ipKeyGenerator } from 'express-rate-limit';
import type { Request, Response } from 'express';
import { asStub } from '@tests/stub';
import {
    addressBlockOf,
    identityOf,
    DEFAULT_RATE_LIMIT_MAX,
    DEFAULT_API_KEY_RATE_LIMIT_MAX,
    DEFAULT_UPLOAD_RATE_LIMIT_MAX,
    INFRASTRUCTURE_RATE_LIMITS,
    KEYED_BY_ADDRESS,
    KEYED_BY_ADDRESS_BLOCK,
    KEYED_BY_AUTHENTICATED_ACCOUNT,
    KEYED_BY_CHALLENGE,
    KEYED_BY_CREDENTIAL_OR_ACCOUNT,
    KEYED_BY_SUBMITTED_EMAIL,
    accountIdOf,
    readBodyField,
    refuseRateLimited
} from '@infrastructure/http/middlewares/rate-limit';
import {
    recordAudit,
    recordAuditLine,
    coreAuditActions
} from '@infrastructure/observability/audit';
import { t } from '@infrastructure/i18n';
import { logger } from '@infrastructure/adapters/logger';
import { rateLimitRefusalsTotal } from '@infrastructure/observability/metrics-rate-limit';

// Only the audit write is replaced; the action names stay real so a renamed action fails here.
jest.mock('@infrastructure/observability/audit', () => ({
    ...jest.requireActual<object>('@infrastructure/observability/audit'),
    recordAudit: jest.fn(),
    recordAuditLine: jest.fn()
}));

describe('rate limit defaults', () => {
    it('keeps the upload budget a small fraction of the browsing budget', () => {
        expect(DEFAULT_UPLOAD_RATE_LIMIT_MAX).toBeLessThan(DEFAULT_RATE_LIMIT_MAX / 2);
    });

    it('sizes the api-key budget above the upload budget, below the browsing one', () => {
        /**
         * A partner integration's steady state is well above one browsing session but must never
         * out-run the address-keyed global brake layered on top of it.
         */
        expect(DEFAULT_API_KEY_RATE_LIMIT_MAX).toBeGreaterThan(DEFAULT_UPLOAD_RATE_LIMIT_MAX);
        expect(DEFAULT_API_KEY_RATE_LIMIT_MAX).toBeLessThan(DEFAULT_RATE_LIMIT_MAX * 2);
    });
});

/**
 * The behavioural property — a SUCCESSFUL request spending the budget — sends a real request
 * through `express-rate-limit`'s middleware, which `no-restricted-imports` treats as an
 * integration concern, so it is proved over real HTTP in a module's integration suite.
 */

/** A request as a limiter sees it: `body` is whatever the parsers left, `ip` the caller. */
const requestWith = (body: unknown, ip: string) => asStub<Request>({ body, ip });

/** A request as the global budget's `skip` sees it: only `method` and `path` matter. */
const requestFor = (method: string, path: string) => asStub<Request>({ method, path });

/**
 * The global browsing budget's own `skip` — an orchestrator's `/livez` and `/readyz` probes, on a fixed
 * interval, must never trip the budget every other caller shares.
 */
describe("the global budget's skip", () => {
    const globalBudget = INFRASTRUCTURE_RATE_LIMITS.find(
        (budget) => budget.name === 'Browsing (global)'
    );

    it('exempts GET /readyz', () => {
        expect(globalBudget?.skip?.(requestFor('GET', '/readyz'))).toBe(true);
    });

    it('does not exempt other methods on /readyz', () => {
        expect(globalBudget?.skip?.(requestFor('POST', '/readyz'))).toBe(false);
    });

    it('exempts GET /livez, and not POST', () => {
        expect(globalBudget?.skip?.(requestFor('GET', '/livez'))).toBe(true);
        expect(globalBudget?.skip?.(requestFor('POST', '/livez'))).toBe(false);
    });

    it('does not exempt GET on any other path', () => {
        expect(globalBudget?.skip?.(requestFor('GET', '/products'))).toBe(false);
    });
});

/** The block a caller at `ip` is bucketed in. */
const blockOf = (ip: string | undefined) => addressBlockOf(asStub<Request>({ ip }));

/** The bucket key the limiter derives for a request. */
const uploaderKey = (request: Partial<Request>) =>
    budgetNamed('Image uploads').keyGenerator?.(asStub<Request>(request));

describe('addressBlockOf', () => {
    /**
     * Node listens dual-stack, so on a direct deploy every IPv4 caller is `::ffff:a.b.c.d`. It used
     * to fall past the /24 mask and get a bucket of its own per address.
     */
    it('puts an IPv4-mapped caller in its IPv4 /24, the same block as the plain address', () => {
        expect(blockOf('::ffff:203.0.113.5')).toBe('203.0.113.0/24');
        expect(blockOf('::ffff:203.0.113.77')).toBe(blockOf('203.0.113.5'));
        expect(blockOf('203.0.113.5')).toBe('203.0.113.0/24');
    });

    it('treats the hex spelling of a mapped address the same way', () => {
        expect(blockOf('::ffff:cb00:7105')).toBe('203.0.113.0/24');
    });

    it('keeps two IPv4 blocks apart', () => {
        expect(blockOf('203.0.113.5')).not.toBe(blockOf('203.0.114.5'));
    });

    it('buckets an IPv6 caller by its /48, the coarser partner of the default key', () => {
        expect(blockOf('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:1::/48');
        expect(blockOf('2001:db8:1:2::1')).toBe(blockOf('2001:db8:1:ffff::9'));
        expect(blockOf('2001:db8:2:2::1')).not.toBe(blockOf('2001:db8:1:2::1'));
    });

    /**
     * The "address" budgets take the library's own default key; the block must stay the wider of
     * the two, so this pins the /56 that default masks IPv6 to.
     */
    it('stays coarser than the library default key, which masks IPv6 to a /56', () => {
        expect(ipKeyGenerator('2001:db8:1:2::1')).toBe('2001:db8:1::/56');
        expect(blockOf('2001:db8:1:2::1')).toBe('2001:db8:1::/48');
    });

    it('gives a request with no address one stable key instead of throwing', () => {
        expect(blockOf(undefined)).toBe('unknown');
    });
});

describe('identityOf', () => {
    it('never keys on a bare sha256 of the email — a Redis dump must not be dictionary-attackable', () => {
        const bare = createHash('sha256').update('ada@example.com').digest('hex');
        const key = identityOf(requestWith({ email: 'ada@example.com' }, '1.2.3.4'));

        expect(key).toMatch(/^[\da-f]{64}$/);
        expect(key).not.toBe(bare);
    });

    it('buckets one account the same however its email is cased', () => {
        expect(identityOf(requestWith({ email: 'Ada@Example.com' }, '1.2.3.4'))).toBe(
            identityOf(requestWith({ email: 'ada@example.com ' }, '5.6.7.8'))
        );
    });

    it('buckets an attempt naming nobody by its address block, not one shared bucket', () => {
        // An unparsed multipart body is exactly this: nothing to read.
        const first = identityOf(requestWith({}, '1.2.3.4'));

        expect(first).toBe(identityOf(requestWith(undefined, '1.2.3.200')));
        expect(first).not.toBe(identityOf(requestWith({}, '9.9.9.9')));
    });
});

/** Reads `rate_limit_refusals_total` for one budget namespace. */
const refusalsOf = (namespace: string) =>
    rateLimitRefusalsTotal
        .get()
        .then(
            (metric) => metric.values.find((value) => value.labels.budget === namespace)?.value ?? 0
        );

/** A response stub that keeps what the envelope sent. */
const capturingResponse = () => {
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    return {
        response: asStub<Response>({
            status,
            setHeader: jest.fn(),
            append: jest.fn(),
            getHeader: jest.fn(),
            removeHeader: jest.fn()
        }),
        status,
        json
    };
};

describe('refuseRateLimited', () => {
    it('counts every refusal against its budget, audited or not', async () => {
        const before = await refusalsOf('metric-test-global');
        const handler = refuseRateLimited({ namespace: 'metric-test-global', audited: false });

        handler(requestFor('GET', '/x'), capturingResponse().response);
        handler(requestFor('GET', '/x'), capturingResponse().response);

        expect(await refusalsOf('metric-test-global')).toBe(before + 2);
    });

    it("keeps one budget's refusals out of another's count", async () => {
        const before = await refusalsOf('metric-test-other');

        refuseRateLimited({ namespace: 'metric-test-global', audited: false })(
            requestFor('GET', '/x'),
            capturingResponse().response
        );

        expect(await refusalsOf('metric-test-other')).toBe(before);
    });
});

describe('identityOf — what a credential attempt names', () => {
    it('falls back to the address block for a non-string or blank email', () => {
        const fallback = identityOf(requestWith({}, '1.2.3.4'));

        expect(identityOf(requestWith({ email: 42 }, '1.2.3.4'))).toBe(fallback);
        expect(identityOf(requestWith({ email: '   ' }, '1.2.3.4'))).toBe(fallback);
        expect(fallback).toBe('anon:1.2.3.0/24');
    });

    it('keys on username when email is absent, folded the same way', () => {
        expect(identityOf(requestWith({ username: ' Ada@Example.com' }, '1.2.3.4'))).toBe(
            identityOf(requestWith({ email: 'ada@example.com' }, '9.9.9.9'))
        );
    });
});

/** A request on a route, for the audit metadata. */
const routeRequest = () =>
    asStub<Request>({ method: 'POST', path: '/upload', ip: '1.2.3.4', headers: {} });

describe('refuseRateLimited — the answer a caller and the audit trail see', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('records one failed SECURITY_RATE_LIMIT_HIT audit for an audited budget', () => {
        refuseRateLimited({ namespace: 'audited-test', audited: true })(
            routeRequest(),
            capturingResponse().response
        );

        expect(recordAudit).toHaveBeenCalledTimes(1);
        expect(recordAudit).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                action: coreAuditActions.SECURITY_RATE_LIMIT_HIT,
                outcome: 'failure',
                metadata: { route: '/upload', method: 'POST' }
            })
        );
    });

    describe("a budget audited 'first'", () => {
        const LIMIT = 3;

        /** A refused request whose limiter counted `used` hits against a limit of {@link LIMIT}. */
        const refusedAt = (used?: number) => {
            const { response, status } = capturingResponse();
            const request = routeRequest();
            if (used !== undefined)
                Object.assign(request, { 'rateLimit:first-test': { used, limit: LIMIT } });

            refuseRateLimited({ namespace: 'first-test', audited: 'first' })(request, response);
            return status;
        };

        it('stores the refusal that took the key one past its limit', () => {
            refusedAt(LIMIT + 1);

            expect(recordAudit).toHaveBeenCalledTimes(1);
            expect(recordAuditLine).not.toHaveBeenCalled();
        });

        it('only logs a later refusal, still counts it and still answers 429', async () => {
            const before = await refusalsOf('first-test');

            const status = refusedAt(LIMIT + 2);

            expect(recordAudit).not.toHaveBeenCalled();
            expect(recordAuditLine).toHaveBeenCalledTimes(1);
            expect(recordAuditLine).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    action: coreAuditActions.SECURITY_RATE_LIMIT_HIT,
                    outcome: 'failure',
                    metadata: { route: '/upload', method: 'POST' }
                })
            );
            expect(await refusalsOf('first-test')).toBe(before + 1);
            expect(status).toHaveBeenCalledWith(429);
        });

        it('stores a refusal that carries no hit count, as the first', () => {
            refusedAt();

            expect(recordAudit).toHaveBeenCalledTimes(1);
            expect(recordAuditLine).not.toHaveBeenCalled();
        });

        it('stores every refusal of a budget audited true', () => {
            const request = routeRequest();
            Object.assign(request, { 'rateLimit:every-test': { used: LIMIT + 2, limit: LIMIT } });

            refuseRateLimited({ namespace: 'every-test', audited: true })(
                request,
                capturingResponse().response
            );

            expect(recordAudit).toHaveBeenCalledTimes(1);
            expect(recordAuditLine).not.toHaveBeenCalled();
        });
    });

    it('records no audit for an unaudited budget, and still answers 429', () => {
        const { response, status } = capturingResponse();

        refuseRateLimited({ namespace: 'quiet-test', audited: false })(routeRequest(), response);

        expect(recordAudit).not.toHaveBeenCalled();
        expect(status).toHaveBeenCalledWith(429);
    });

    it('answers problem details with the RATE_LIMITED code', () => {
        const { response, json } = capturingResponse();

        refuseRateLimited({ namespace: 'envelope-test', audited: false })(routeRequest(), response);

        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'Too Many Requests',
                status: 429,
                errors: [expect.objectContaining({ code: 'RATE_LIMITED' })]
            })
        );
    });

    it('logs the refusal even when it is not audited', () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);

        refuseRateLimited({ namespace: 'log-test', audited: false })(
            routeRequest(),
            capturingResponse().response
        );

        expect(warn).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ statusCode: 429 })
        );
    });
});

/**
 * The infrastructure budget with this `name`.
 * @throws {Error} when no budget has that name
 */
const budgetNamed = (name: string) => {
    const found = INFRASTRUCTURE_RATE_LIMITS.find((budget) => budget.name === name);
    if (!found) throw new Error(`no budget named ${name}`);
    return found;
};

/** The api-key budget's bucket for a personal token with this public id. */
const tokenBucketOf = (credentialId: string) =>
    budgetNamed('Api-key requests').keyGenerator?.(
        asStub<Request>({ credentialId, credentialKind: 'personal_token' })
    );

describe('the three budgets this file owns — what each one declares', () => {
    it.each([
        ['Browsing (global)', 'global', 'NODE_RATE_LIMIT_MAX', DEFAULT_RATE_LIMIT_MAX, false],
        [
            'Api-key requests',
            'api-key',
            'NODE_API_KEY_RATE_LIMIT_MAX',
            DEFAULT_API_KEY_RATE_LIMIT_MAX,
            'first'
        ],
        [
            'Image uploads',
            'uploads',
            'NODE_UPLOAD_RATE_LIMIT_MAX',
            DEFAULT_UPLOAD_RATE_LIMIT_MAX,
            true
        ]
    ])(
        '%s: namespace, variable, default, shared window, audit',
        (name, namespace, variable, max, audited) => {
            const budget = budgetNamed(name);

            expect(budget).toMatchObject({
                namespace,
                environmentVariable: variable,
                defaultMax: max,
                windowMs: 'shared',
                audited
            });
            expect(budget.bounds).toMatch(/\S/);
            expect(budget.keyedBy).toMatch(/\S/);
        }
    );

    it('keys the global budget on the address, the api-key budget on its credential', () => {
        expect(budgetNamed('Browsing (global)').keyedBy).toBe(KEYED_BY_ADDRESS);
        expect(budgetNamed('Image uploads').keyedBy).toBe(KEYED_BY_CREDENTIAL_OR_ACCOUNT);
        expect(budgetNamed('Api-key requests').keyedBy).toMatch(/credential/);
        expect(
            budgetNamed('Api-key requests').keyGenerator?.(
                asStub<Request>({ credentialId: 'key-1' })
            )
        ).toBe('key-1');
    });

    it.each([
        ['an sk_ key', 'api_key', true],
        ['a personal token', 'personal_token', false],
        ['a session', 'session', false]
    ] as const)('refunds the address limit for %s: %s', (_label, credentialKind, refunded) => {
        const request = asStub<Request>({ credentialKind, credentialId: 'cred-1' });

        expect(
            budgetNamed('Browsing (global)').requestWasSuccessful?.(request, asStub<Response>({}))
        ).toBe(refunded);
    });

    it('keys the api-key budget on the credential, so each token has a bucket of its own', () => {
        expect(tokenBucketOf('pat_aaaaaaaa')).toBe('pat_aaaaaaaa');
        expect(tokenBucketOf('pat_bbbbbbbb')).toBe('pat_bbbbbbbb');
    });

    describe('the upload budget key', () => {
        it('counts an api-key upload against its credential', () => {
            expect(
                uploaderKey({
                    credentialId: 'key-1',
                    credentialKind: 'api_key',
                    ip: '203.0.113.5'
                })
            ).toBe('key:key-1');
        });

        it("counts a personal token's upload against its owner's account, the bucket the session uses", () => {
            const authContext = asStub<NonNullable<Request['authContext']>>({ id: 'user-1' });
            const token = {
                authContext,
                credentialId: 'pat_abcdefgh',
                credentialKind: 'personal_token',
                ip: '203.0.113.5'
            } as const;

            expect(uploaderKey(token)).toBe('account:user-1');
            expect(uploaderKey({ authContext, credentialKind: 'session', ip: '203.0.113.5' })).toBe(
                'account:user-1'
            );
        });

        it('counts a signed-in upload against the account, whatever address it comes from', () => {
            const authContext = asStub<NonNullable<Request['authContext']>>({ id: 'user-1' });

            expect(uploaderKey({ authContext, ip: '203.0.113.5' })).toBe('account:user-1');
            expect(uploaderKey({ authContext, ip: '198.51.100.9' })).toBe('account:user-1');
        });

        it('falls back to the address block when nobody was resolved', () => {
            expect(uploaderKey({ ip: '203.0.113.5' })).toBe('203.0.113.0/24');
        });
    });

    it('gives every keyedBy label words, and no two labels the same words', () => {
        const labels = [
            KEYED_BY_ADDRESS,
            KEYED_BY_ADDRESS_BLOCK,
            KEYED_BY_SUBMITTED_EMAIL,
            KEYED_BY_AUTHENTICATED_ACCOUNT,
            KEYED_BY_CHALLENGE,
            KEYED_BY_CREDENTIAL_OR_ACCOUNT
        ];

        for (const label of labels) expect(label).toMatch(/\S/);
        expect(new Set(labels).size).toBe(labels.length);
    });
});

describe('accountIdOf and readBodyField', () => {
    it("keys on the caller's authenticated account", () => {
        expect(accountIdOf(asStub<Request>({ authContext: { id: 'acc-1' } }))).toBe('acc-1');
    });

    it.each([[null], ['text'], [42], [undefined]])(
        'reads no field off a body that is %p',
        (body) => {
            expect(readBodyField(asStub<Request>({ body }), 'email')).toBeUndefined();
        }
    );

    it('reads a string field and ignores a non-string one', () => {
        const request = asStub<Request>({ body: { email: 'a@b.c', age: 3 } });

        expect(readBodyField(request, 'email')).toBe('a@b.c');
        expect(readBodyField(request, 'age')).toBeUndefined();
    });
});

describe('refuseRateLimited — what the refusal says', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('names the rate-limit rung in the log and sends the localised message', () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
        const { response, json } = capturingResponse();

        refuseRateLimited({ namespace: 'say-test', audited: false })(routeRequest(), response);

        expect(warn).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ rung: 'rate-limit' })
        );
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ message: t('generic.error-rate-limited') })]
            })
        );
        expect(t('generic.error-rate-limited')).toMatch(/\S/);
    });

    it('names its budget once and sends one wait: Retry-After equals details.retryAfter', () => {
        const { response, json } = capturingResponse();

        refuseRateLimited({ namespace: 'policy-test', audited: false }, 42)(
            routeRequest(),
            response
        );

        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [
                    expect.objectContaining({
                        details: { policy: 'policy-test', retryAfter: 42 }
                    })
                ]
            })
        );
        expect(response.setHeader).toHaveBeenCalledWith('Retry-After', '42');
        // No limiter announced it (a budget charged by hand), so the refusal lists it with a=0.
        expect(response.append).toHaveBeenCalledTimes(1);
        expect(response.append).toHaveBeenCalledWith('RateLimit', '"policy-test";a=0;w=42');
    });
});
