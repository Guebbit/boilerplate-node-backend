/**
 * @module
 * The account route table — where getting the router wrong is an account takeover. Three
 * arrangements are load-bearing and invisible to a type checker: `router.use(noStore)` must cover
 * every route (`setCache` must not override it on `GET /account`); credential routes
 * must carry BOTH rate-limit budgets; token-bearing routes are deliberately public — the token IS
 * the credential.
 */

import {
    routeSignatures,
    routerMiddleware,
    guardsOn,
    chainOf,
    effectiveRouteTable
} from '@tests/routes';

jest.mock('@infrastructure/http/middlewares/cache', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').cacheMock()
);
jest.mock('@infrastructure/http/middlewares/rate-limit', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').securityMock()
);
jest.mock('@infrastructure/http/middlewares/upload', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').storageMock()
);

import { router } from '@modules/account/routes';

/** Routes whose credential is a token in the URL or a cookie, not an access token. */
const TOKEN_BEARING = [
    'POST /restore',
    'POST /password/reset/confirm',
    'POST /email-verification/confirm',
    'POST /email-change/confirm',
    'POST /email-change/undo',
    'POST /refresh',
    'POST /logout'
];

/**
 * Routes that must carry all three `credentialLimiters` budgets. `POST /signup` and `POST /password/reset`
 * are deliberately NOT here — see `account routes — signup and reset rate limiting` below for why
 * they carry `signupLimiters`/`resetRequestLimiters` instead.
 */
const RATE_LIMITED = [
    'POST /login',
    'POST /password/reset/confirm',
    'POST /restore',
    'POST /password',
    'POST /email-change',
    'POST /reauth',
    'POST /email-verification/confirm',
    'POST /email-change/confirm',
    'POST /email-change/undo',
    'POST /login/2fa',
    'POST /login/restore',
    'POST /login/2fa/send',
    'GET /oauth/:provider',
    'GET /oauth/:provider/callback'
];

/** The credential routes that run `isAuth` first, and so key their per-account budget on the signed-in account. */
const SESSION_KEYED = new Set(['POST /password', 'POST /email-change', 'POST /reauth']);

/**
 * The Account group: the ten routes (nine here, `GET /consultations` in `audit-logs`) a personal
 * token may reach. Each admits a session or a token and asks `read:Account` or `write:Account`.
 */
const ACCOUNT_GROUP = [
    ['GET /', 'read'],
    ['PUT /', 'write'],
    ['PATCH /', 'write'],
    ['DELETE /email-change', 'write'],
    ['POST /email-change/resend', 'write'],
    ['GET /sessions', 'read'],
    ['GET /sessions/:sessionId', 'read'],
    ['POST /email-verification/resend', 'write'],
    ['GET /export', 'read']
] as const;

/** Routes that act on the caller's own account, outside the Account group, and therefore demand a live session. */
const AUTHENTICATED = [
    'DELETE /',
    'POST /password',
    'POST /email-change',
    'POST /reauth',
    'GET /reauth',
    'POST /reauth/methods/:method/send',
    'DELETE /sessions',
    'DELETE /sessions/:sessionId',
    'POST /export',
    'GET /export/file',
    'GET /2fa',
    'POST /2fa/disable',
    'POST /2fa/methods/:method/setup',
    'POST /2fa/methods/:method/send',
    'POST /2fa/methods/:method/confirm',
    'POST /2fa/methods/:method/remove',
    'POST /2fa/backup-codes'
];

describe('account routes — what is mounted', () => {
    it('mounts exactly the documented endpoints, in the documented order', () => {
        expect(routeSignatures(router)).toEqual([
            'GET /',
            'PUT /',
            'PATCH /',
            'POST /email-change',
            'DELETE /email-change',
            'POST /email-change/resend',
            'DELETE /',
            'POST /restore',
            'POST /login',
            'POST /signup',
            'POST /password/reset',
            'POST /password/reset/confirm',
            'POST /password',
            'POST /password/check',
            'GET /reauth',
            'POST /reauth',
            'POST /reauth/methods/:method/send',
            'POST /refresh',
            'POST /logout',
            'DELETE /sessions',
            'GET /sessions',
            'POST /sessions/current/touch',
            'GET /sessions/:sessionId',
            'DELETE /sessions/:sessionId',
            'POST /email-verification/resend',
            'POST /email-verification/confirm',
            'POST /email-change/confirm',
            'POST /email-change/undo',
            'POST /export',
            'GET /export',
            'GET /export/file',
            'POST /login/2fa/send',
            'POST /login/2fa',
            'POST /login/restore',
            'GET /2fa',
            'POST /2fa/disable',
            'POST /2fa/methods/:method/setup',
            'POST /2fa/methods/:method/send',
            'POST /2fa/methods/:method/confirm',
            'POST /2fa/methods/:method/remove',
            'POST /2fa/backup-codes',
            'GET /oauth/links',
            'POST /oauth/links/:provider',
            'DELETE /oauth/links/:provider',
            'GET /oauth/:provider',
            'GET /oauth/:provider/callback'
        ]);
    });

    it('reads the caller and forbids storing the answer, for the whole router', () => {
        /**
         * Order matters as much as presence: `noStore` after `getAuth` is fine, but both must be
         * above every route, which `guardsOn` checks per endpoint below.
         */
        expect(routerMiddleware(router)).toEqual(['getAuth', 'noStore']);
    });

    it.each(routeSignatures(router))('%s is marked no-store', (signature) => {
        /**
         * The one that regressed before: a profile is the caller's identity and must never be
         * stored by a shared cache or a browser. Asserted per route so a route mounted above the
         * `use` — which would be silently storable — fails here.
         */
        expect(guardsOn(router, signature)).toContain('noStore');
    });
});

describe('account routes — authorization', () => {
    it.each(AUTHENTICATED)('%s requires a live session', (signature) => {
        expect(guardsOn(router, signature)).toContain('isAuth');
    });

    it.each(TOKEN_BEARING)('%s stays public, because the token is the credential', (signature) => {
        /**
         * Deliberate. A caller completing a password reset has no access token by definition; a
         * caller logging out is destroying the one they have. `isAuth` here breaks the flow.
         */
        expect(guardsOn(router, signature)).not.toContain('isAuth');
    });

    it.each(['POST /login', 'POST /signup', 'POST /password/reset'])(
        '%s stays public, because it is how a session begins',
        (signature) => {
            expect(guardsOn(router, signature)).not.toContain('isAuth');
        }
    );

    it.each(ACCOUNT_GROUP)(
        '%s admits a session or a personal token, and asks %s:Account',
        (signature, action) => {
            const row = effectiveRouteTable(router).find(
                ({ method, path }) => `${method} ${path}` === signature
            );

            expect(guardsOn(router, signature)).toContain('isAuthOrOwnerToken');
            expect(guardsOn(router, signature)).not.toContain('isAuth');
            expect(row?.permissions).toEqual([{ action, subject: 'Account' }]);
        }
    );

    it('keys no other route: what you may do to your own record follows from being signed in', () => {
        /**
         * An operational lever across every account, such as a reaper, is a nightly job
         * (`reap:inactive-accounts`), never a route here.
         */
        const group = new Set<string>(ACCOUNT_GROUP.map(([signature]) => signature));
        const keyed = routeSignatures(router).filter(
            (signature) =>
                !group.has(signature) &&
                guardsOn(router, signature).includes('requirePermissionGuard')
        );

        expect(keyed).toEqual([]);
    });

    it('mounts no route that sweeps tokens across accounts', () => {
        expect(routeSignatures(router)).not.toContain('DELETE /tokens/expired');
    });
});

describe('account routes — credential rate limiting', () => {
    it.each(RATE_LIMITED)('%s carries ALL the credential budgets', (signature) => {
        const limiters = chainOf(router, signature).filter((entry) =>
            entry.startsWith('credentials-')
        );

        /**
         * The per-account budget (the named account's, or the signed-in account's), a forged
         * device cookie, address AND address-block: each is keyed differently and defends an
         * attack the others miss. Any one missing reads as protected and is not.
         */
        expect(limiters).toEqual([
            SESSION_KEYED.has(signature) ? 'credentials-signed-in' : 'credentials-identity',
            'credentials-device',
            'credentials-address',
            'credentials-block'
        ]);
    });

    it('authenticates before rate-limiting, so the per-account budget is keyed on the signed-in account', () => {
        /**
         * On these routes the body names no account, so the budget reads the signed-in account's. Reversed,
         * it would fall back to the address block.
         */
        for (const signature of SESSION_KEYED) {
            const chain = chainOf(router, signature);

            expect(chain.indexOf('isAuth')).toBeLessThan(chain.indexOf('credentials-signed-in'));
        }
    });

    it('leaves the non-credential routes unbudgeted', () => {
        /**
         * The global brake covers these. A per-route credential budget on, say, the address book
         * would spend a login allowance on ordinary browsing.
         */
        const unexpected = routeSignatures(router).filter(
            (signature) =>
                !RATE_LIMITED.includes(signature) &&
                chainOf(router, signature).some((entry) => entry.startsWith('credentials-'))
        );

        expect(unexpected).toEqual([]);
    });
});

describe('account routes — signup and reset rate limiting', () => {
    /**
     * `credentialLimiters`' `skipSuccessfulRequests` spends nothing on the 201/200 these two
     * routes answer with on their OWN abuse (a Sybil signup, a mail-bombing reset request) — see
     * `signupLimiters`'/`resetRequestLimiters`' own docs in `rate-limits.ts`. Each carries its own
     * three-dimension budget instead, and neither may carry `credentialLimiters` at all.
     */
    it.each([
        ['POST /signup', ['signup-identity', 'signup-address', 'signup-block']],
        ['POST /password/reset', ['reset-identity', 'reset-address', 'reset-block']]
    ])('%s carries ALL THREE budgets, and no credentialLimiters', (signature, labels) => {
        const chain = chainOf(router, signature);
        const [prefix] = labels[0].split('-', 1);

        expect(chain.filter((entry) => entry.startsWith(`${prefix}-`))).toEqual(labels);
        expect(chain.some((entry) => entry.startsWith('credentials-'))).toBe(false);
    });
});

describe('account routes — the per-mailbox mail budget', () => {
    /**
     * The mail goes to whatever address the BODY names, so the budget on that mailbox is what
     * bounds the victim; it runs after the caller's own budgets and before the challenge gate.
     */
    it.each([
        ['POST /signup', 'signup-block'],
        ['POST /password/reset', 'reset-block']
    ])(
        '%s charges the named mailbox, after its own budgets and before the gate',
        (signature, lastLabel) => {
            const chain = chainOf(router, signature);

            expect(chain).toContain('mailRecipientLimiter');
            expect(chain.indexOf('mailRecipientLimiter')).toBeGreaterThan(chain.indexOf(lastLabel));
            expect(chain.indexOf('mailRecipientLimiter')).toBeLessThan(
                chain.indexOf('humanChallengeGate')
            );
        }
    );

    it('mounts it on no other route (the services charge the recipients they choose)', () => {
        const unexpected = routeSignatures(router).filter(
            (signature) =>
                signature !== 'POST /signup' &&
                signature !== 'POST /password/reset' &&
                chainOf(router, signature).includes('mailRecipientLimiter')
        );

        expect(unexpected).toEqual([]);
    });
});

describe('account routes — human-challenge gate (rung 3)', () => {
    it.each([
        ['POST /signup', 'signup-block'],
        ['POST /password/reset', 'reset-block']
    ])('%s carries humanChallengeGate, after its own rate-limit budget', (signature, lastLabel) => {
        const chain = chainOf(router, signature);

        expect(chain).toContain('humanChallengeGate');
        /**
         * A spent budget should not reach the gate at all — see rate-limits.ts's own reasoning
         * for mounting a budget before the cost it exists to avoid.
         */
        expect(chain.indexOf('humanChallengeGate')).toBeGreaterThan(chain.indexOf(lastLabel));
    });

    it('mounts the gate on no other route', () => {
        const unexpected = routeSignatures(router).filter(
            (signature) =>
                signature !== 'POST /signup' &&
                signature !== 'POST /password/reset' &&
                chainOf(router, signature).includes('humanChallengeGate')
        );

        expect(unexpected).toEqual([]);
    });
});

describe('account routes — uploads', () => {
    it.each(['PUT /', 'PATCH /'])(
        '%s accepts the imageUpload field and validates what arrives',
        (signature) => {
            const chain = chainOf(router, signature);

            expect(chain).toContain('upload.image');
            expect(chain).toContain('validateUploadedImages');
            expect(chain).toContain('quarantineUploadedImages');
        }
    );

    it('POST /signup mounts no upload middleware: a stranger writes nothing to the store', () => {
        const chain = chainOf(router, 'POST /signup');

        expect(chain).not.toContain('upload.image');
        expect(chain).not.toContain('quarantineUploadedImages');
    });

    it('caches nothing anywhere', () => {
        /**
         * The counterpart to `noStore`: not one route in this module may be stored, so not one
         * may mount `setCache`. This is the assertion that would have caught the regression the
         * header describes, at the router rather than at the header.
         */
        const cached = routeSignatures(router).filter((signature) =>
            chainOf(router, signature).some((entry) => entry.startsWith('setCache'))
        );

        expect(cached).toEqual([]);
    });
});
