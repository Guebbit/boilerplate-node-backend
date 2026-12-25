/**
 * @module
 * Rate limiting's shared machinery, plus the three budgets no module owns.
 *
 * Owns:    the global burst brake (`rateLimiter`), the api-key budget (`apiKeyLimiter`,
 *          credential-keyed), and the image-upload budget (`uploadLimiter`, shared by every module whose
 *          routes accept an image upload).
 * Shares:  {@link buildRateLimiter} — every module's own `rate-limits.ts` budget goes through the
 *          same factory as this file's three.
 * Backing: one Redis-or-memory store (`rate-limit-store.ts`) that falls back to counting in memory
 *          on a store error, answers through the shared error envelope, never express-rate-limit's
 *          own plain-text body.
 *
 * @see docs/understand/security.md#the-rate-limit-budgets
 */

import { isIPv4 } from 'node:net';
import type { Request, RequestHandler, Response } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import type { Options, RateLimitInfo, Store } from 'express-rate-limit';
import { logger } from '@infrastructure/adapters/logger';
import {
    recordAudit,
    recordAuditLine,
    coreAuditActions
} from '@infrastructure/observability/audit';
import { rateLimitRefusalsTotal } from '@infrastructure/observability/metrics-rate-limit';
import { rateLimitStore } from '@infrastructure/http/middlewares/rate-limit-store';
import { rateLimitBudgetConfig, rateLimitConfig } from '@infrastructure/http/config';
import { callerContextOf } from '@infrastructure/http/request';
import { refuseAntibot } from '@infrastructure/http/middlewares/antibot-log';
import { generateRateLimited, rateLimitItem } from '@infrastructure/http/response';
import { normalizeEmail } from '@infrastructure/persistence/normalize-email';
import { pseudonymise } from '@infrastructure/security/pseudonymise';
import type { CallerContext, RateLimitBudget } from '@types';
import { infrastructureRateLimitData } from './rate-limits.generated';

/**
 * Default per-address budget, used when `NODE_RATE_LIMIT_MAX` is unset: sized for browsing rather
 * than for guessing.
 */
export const DEFAULT_RATE_LIMIT_MAX = infrastructureRateLimitData.global.defaultMax;

/**
 * Image uploads allowed per window, per UPLOADER: api key, else account, else address block.
 *
 * Sized well above what one legitimate session needs (bulk image edits included) and well
 * below the global brake — the cost here is CPU (the `worker.image.digest` pipeline), not a spam
 * email, so `skipSuccessfulRequests` stays off: a well-formed upload is the expensive case, not a
 * rejected one.
 */
export const DEFAULT_UPLOAD_RATE_LIMIT_MAX = infrastructureRateLimitData.uploads.defaultMax;

/**
 * Requests allowed per window, per api-key or personal-token CREDENTIAL.
 *
 * Sized like a webhook's own budget: well above one legitimate integration's steady
 * state, well below the global brake, so it bounds a misbehaving or compromised credential
 * without a partner ever noticing it during normal use.
 */
export const DEFAULT_API_KEY_RATE_LIMIT_MAX = infrastructureRateLimitData.apiKey.defaultMax;

/**
 * Count a refused budget, and audit it when the budget is `audited` — the one record every refusal
 * leaves, whether a limiter at the route door or a service asking the budget itself made it.
 * The count is always taken. A `repeat` refusal of a budget audited `'first'` leaves the audit
 * LINE only, not the stored row: the first refusal of a key in a window is the row.
 *
 * @param budget - the budget that was spent
 * @param context - who asked
 * @param metadata - what to record beside the action (the route, for a limiter)
 * @param repeat - this refusal is not the first of its key in the window
 */
export const recordBudgetRefusal = (
    budget: Pick<RateLimitBudget, 'namespace' | 'audited'>,
    context: CallerContext,
    metadata: Record<string, string> = {},
    repeat = false
): void => {
    rateLimitRefusalsTotal.inc({ budget: budget.namespace });
    if (!budget.audited) return;

    const event = {
        action: coreAuditActions.SECURITY_RATE_LIMIT_HIT,
        outcome: 'failure',
        metadata
    } as const;
    if (repeat) recordAuditLine(context, event);
    else recordAudit(context, event);
};

/**
 * The window a budget counts in: its own milliseconds, or the shared `NODE_RATE_LIMIT_WINDOW_MS`
 * for a budget that says `'shared'`.
 *
 * @param budget - the budget to read
 */
const budgetWindowMs = (budget: Pick<RateLimitBudget, 'windowMs'>): number =>
    budget.windowMs === 'shared' ? rateLimitConfig().NODE_RATE_LIMIT_WINDOW_MS : budget.windowMs;

/**
 * Whole seconds from now until a window resets, at least 1 — the one rounding every rate-limit
 * answer uses (`Retry-After`, and `w` in the `RateLimit` header).
 *
 * @param resetTime - when the window resets; absent means "now", so the answer is the minimum
 */
const secondsUntil = (resetTime: Date | undefined): number =>
    Math.max(1, Math.ceil(((resetTime?.getTime() ?? Date.now()) - Date.now()) / 1000));

/**
 * The request property a budget's limiter records its {@link RateLimitInfo} under. One slot per
 * budget by default, so a limiter that skips a request leaves nothing behind for a later one to
 * mistake for its own numbers.
 *
 * @param budget - the budget to name a slot for
 */
const infoSlotOf = (budget: BudgetFacts): string =>
    budget.requestPropertyName ?? `rateLimit:${budget.namespace}`;

/**
 * What a refusal needs to know of a budget. The window is optional because a budget a service
 * charges by hand may answer without ever having run a limiter.
 */
type BudgetFacts = Pick<RateLimitBudget, 'namespace' | 'requestPropertyName'> &
    Partial<Pick<RateLimitBudget, 'windowMs'>>;

/**
 * Appends this budget's entry to the `RateLimit-Policy` and `RateLimit` response headers, in the
 * current IETF draft's syntax: one named item per budget the request passed, so stacked limiters
 * all show instead of the last one overwriting the rest.
 * https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/
 *
 * Written by us, not by express-rate-limit: its `draft-8` writer always adds `pk`, a truncated
 * unsalted hash of the caller's key (an IPv4 address for the global budget). `pk` identifies the
 * caller, so nothing here sends it.
 *
 * @param budget - the budget whose limiter ran
 * @param request - carries the limiter's {@link RateLimitInfo}; absent when it skipped
 * @param response - receives the headers
 */
const announceBudget = (budget: BudgetFacts, request: Request, response: Response): void => {
    const info = rateLimitInfoOf(request, infoSlotOf(budget));
    if (!info) return;

    const name = JSON.stringify(budget.namespace);
    const windowSeconds = Math.ceil(
        budgetWindowMs({ windowMs: budget.windowMs ?? 'shared' }) / 1000
    );
    response.append(
        'RateLimit-Policy',
        `${name};q=${String(info.limit)};w=${String(windowSeconds)}`
    );
    response.append(
        'RateLimit',
        rateLimitItem(budget.namespace, Math.max(0, info.remaining), secondsUntil(info.resetTime))
    );
};

/**
 * What a caller sees when a budget is spent: the shared error envelope, never express-rate-limit's
 * own plain-text body.
 *
 * `audited` is opt-in per budget, and says what a refusal leaves:
 *   true:    a stored row for every refusal. A burst of them IS what credential stuffing looks
 *            like, and the one signal that arrives before an account is taken.
 *   'first': a row for the first refusal of a key per window (a key's own limit), a line for the
 *            rest (`used > limit + 1`). A hand-charged budget has no hit count: it is the first.
 *   false:   no row. The global brake: a port scan would just bury the trail in noise.
 * `'first'` is not a promise: in an outage each process counts alone (a row each), and a Redis
 * reply lost after the increment can skip the number, so a window may have lines and no row.
 * The line and the metric are always there.
 */
export const refuseRateLimited =
    (
        budget: Pick<RateLimitBudget, 'namespace' | 'audited'> & BudgetFacts,
        handChargedSeconds?: number
    ) =>
    (request: Request, response: Response): Response => {
        /**
         * With the library's own headers off it sets no `Retry-After` either: `rejectResponse`
         * writes it (RFC 9110 §10.2.3) from the wait below, beside the budget's `RateLimit` entry.
         * A budget charged by hand has no info to read, so its caller passes the wait it computed.
         */
        announceBudget(budget, request, response);
        const info = rateLimitInfoOf(request, infoSlotOf(budget));
        const seconds = info ? secondsUntil(info.resetTime) : (handChargedSeconds ?? 1);

        recordBudgetRefusal(
            budget,
            callerContextOf(request),
            { route: request.path, method: request.method },
            budget.audited === 'first' && info !== undefined && info.used > info.limit + 1
        );

        /**
         * Every refusal, audited or not — `src/app.ts` mounts the global limiter before
         * `installRequestContext` mounts the request logger, so a 429 short-circuits before
         * anything else would record it, leaving the global brake with no trace at all.
         */
        return refuseAntibot(
            'rate-limit',
            request,
            response,
            429,
            generateRateLimited(seconds, { details: { policy: budget.namespace } }).errors
        );
    };

/**
 * Where express-rate-limit's own configuration checks report, in place of its default `console`.
 *
 * The one that matters is an `X-Forwarded-For` arriving while `trust proxy` is off: a proxy sits in
 * front and nobody counted it, so every caller shares one bucket. The library checks once per
 * limiter, on its first request.
 * https://express-rate-limit.mintlify.app/reference/error-codes
 */
const limiterLogger = {
    warn: (problem: unknown): void =>
        logger.warn('rate-limit: express-rate-limit warns about this deployment', problem),
    error: (problem: unknown): void =>
        logger.error('rate-limit: express-rate-limit reports a misconfiguration', problem)
};

/**
 * The typed reader of one budget's variable, built once per namespace: defining a config slice
 * is not free, and a budget's limit is asked for more than once while its limiter is built.
 */
const limitReaders = new Map<string, ReturnType<typeof rateLimitBudgetConfig>>();

/**
 * The request ceiling a budget's variable configures, or its default. The variable is read at
 * call time, so an environment changed after the reader was built is honoured.
 *
 * @param budget - the budget to read
 */
const budgetLimit = (budget: RateLimitBudget): number => {
    const reader =
        limitReaders.get(budget.namespace) ?? rateLimitBudgetConfig(budget.namespace, [budget]);
    limitReaders.set(budget.namespace, reader);
    return reader()[budget.environmentVariable];
};

/**
 * A {@link RateLimitBudget}'s data, turned into the actual Express middleware — the single place
 * every module-owned and infrastructure-owned limiter alike is built from.
 */
export const buildRateLimiter = (budget: RateLimitBudget): RequestHandler => {
    const limiter = rateLimit({
        store: rateLimitStore(
            budget.namespace,
            budget.escalation && { limit: budgetLimit(budget), ...budget.escalation }
        ),
        windowMs: budgetWindowMs(budget),
        // Off: `announceBudget` writes the headers (see there for why not the library).
        standardHeaders: false,
        legacyHeaders: false,
        handler: refuseRateLimited(budget),
        // `logger` shipped in express-rate-limit 8.5.0. https://github.com/express-rate-limit/express-rate-limit/releases
        logger: limiterLogger,
        limit: budgetLimit(budget),
        skipSuccessfulRequests: budget.skipSuccessfulRequests ?? false,
        ...(budget.keyGenerator ? { keyGenerator: budget.keyGenerator } : {}),
        ...(budget.requestWasSuccessful
            ? { requestWasSuccessful: budget.requestWasSuccessful }
            : {}),
        requestPropertyName: infoSlotOf(budget),
        ...(budget.skip ? { skip: budget.skip } : {})
    });

    /**
     * The limiter records its info on the request and calls `next` when the request fits; the
     * headers follow on that same pass. A refusal never reaches `next`: `refuseRateLimited` writes
     * them there.
     */
    return (request, response, next) =>
        limiter(request, response, (error?: unknown) => {
            if (error === undefined) announceBudget(budget, request, response);
            next(error);
        });
};

/**
 * One store per budget charged by hand, built on first use. A budget charged through
 * {@link chargeBudget} must count in ONE store whichever door charges it, or an in-process store
 * would hold a separate tally per door.
 */
const chargedStores = new Map<string, Store>();

/**
 * The store a hand-charged budget counts in, built and initialised once.
 *
 * @param budget - the budget whose window the store takes
 */
const chargedStoreOf = (budget: RateLimitBudget): Store => {
    const existing = chargedStores.get(budget.namespace);
    if (existing) return existing;

    const store = rateLimitStore(budget.namespace);
    /**
     * The one option a store reads, replayed here because no `rateLimit()` instance calls `init`.
     * Cast: `windowMs` is the only option `MemoryStore.init` and `RedisStore.init` read; the rest
     * of `Options` is the limiter's. The test "answers whole seconds until reset, rounded up"
     * (`rate-limit-build.test.ts`) breaks if a store starts reading another one.
     */
    const storeOptions = { windowMs: budgetWindowMs(budget) };
    store.init(storeOptions as Options);
    chargedStores.set(budget.namespace, store);
    return store;
};

/** What {@link chargeBudget} answers: whether the charge fit, and how long until the window resets. */
export interface BudgetCharge {
    /** False once the key has spent the budget; the work it asked for must not run. */
    allowed: boolean;
    /** Whole seconds until the key's window resets, at least 1 — for a `Retry-After` header. */
    retryAfterSeconds: number;
}

/**
 * Spend one unit of a budget for `key`, from code that is not an Express route — the way a service
 * charges a recipient it chose itself. Counts in the same store, window and limit as the budget's
 * own middleware would, so one budget has one tally.
 *
 * @param budget - the declared budget (its limit is `budgetLimit`'s, env override included)
 * @param key - what is being counted, already pseudonymised if it names a person
 */
export const chargeBudget = async (budget: RateLimitBudget, key: string): Promise<BudgetCharge> => {
    /**
     * `async`, so `chargedStoreOf` throwing synchronously still reaches the caller as a rejection;
     * that rejection is the caller's to handle, who knows
     * what refusing means for its own door.
     */
    const { totalHits, resetTime } = await chargedStoreOf(budget).increment(key);

    return {
        allowed: totalHits <= budgetLimit(budget),
        retryAfterSeconds: secondsUntil(resetTime)
    };
};

/**
 * `keyedBy` label for a budget bucketed on the caller's single address — shared so every such
 * budget's row in the generated table reads as the same sentence.
 *
 * @see docs/understand/security.md#the-rate-limit-budgets
 */
export const KEYED_BY_ADDRESS = 'address (IPv6 /56)';

/** `keyedBy` label for a budget bucketed on the caller's address BLOCK — see {@link addressBlockOf}. */
export const KEYED_BY_ADDRESS_BLOCK = 'address block (IPv4 /24, IPv6 /48)';

/** `keyedBy` label for a budget bucketed on a submitted email — see {@link identityOf}. */
export const KEYED_BY_SUBMITTED_EMAIL =
    'the submitted email or username, normalised and pseudonymised (falls back to address block when absent)';

/** `keyedBy` label for a budget bucketed on the caller's authenticated account. */
export const KEYED_BY_AUTHENTICATED_ACCOUNT = 'the authenticated account';

/**
 * The account-keyed budget's `keyGenerator`: the caller's account, resolved by `getAuth` before
 * any route that mounts such a budget runs — so `authContext` is always present and the `!` is a
 * fact `isAuth` already proved, not a suppression.
 */
export const accountIdOf = (request: Request): string => request.authContext!.id;

/**
 * The two fields every account-keyed budget carries: its table label and its `keyGenerator`.
 * Spread into the budget so no one of them can name the account in one and key on another.
 */
export const ACCOUNT_KEYING = {
    keyedBy: KEYED_BY_AUTHENTICATED_ACCOUNT,
    keyGenerator: accountIdOf
} as const;

/** `keyedBy` label for a budget bucketed on a hashed challenge string, falling back to the address block. */
export const KEYED_BY_CHALLENGE =
    'the challenge string, hashed: from the body, else the OAuth continuation cookie (falls back to address block when absent)';

/**
 * One string field off a JSON request body — undefined when the body isn't an object, the field
 * is absent, or it isn't a string. The shape every keying function that reads a submitted value
 * (rather than the caller's address) goes through, so that shape check exists exactly once.
 *
 * @param field - the body property to read
 */
export const readBodyField = (request: Request, field: string): string | undefined => {
    const body: unknown = request.body;
    const value =
        typeof body === 'object' && body !== null
            ? // The `typeof 'object'` and non-null checks above prove `body` is an object; a missing
              // field reads `undefined`.
              (body as Record<string, unknown>)[field]
            : undefined;
    return typeof value === 'string' ? value : undefined;
};

/**
 * Who a credential attempt names, normalised the way the login lookup normalises it — otherwise
 * `Ada@Example.com` and `ada@example.com` are two budgets for one account.
 *
 * Pseudonymised (keyed HMAC, never a bare hash) because the key reaches Redis: a `KEYS *` or RDB
 * dump must not hand over the user list, and a bare `sha256(email)` is dictionary-attacked from a
 * breach list.
 *
 * An attempt naming nobody falls back to the caller's address block, not one shared bucket. A
 * multipart body is still unparsed when a limiter runs, so a shared bucket would let five junk
 * uploads lock every multipart signup out site-wide.
 *
 * Shared machinery: reused by every module's own budget keyed on a submitted email rather than
 * the caller's address.
 */
export const identityOf = (request: Request): string => {
    const named = readBodyField(request, 'email') ?? readBodyField(request, 'username');
    const identity = named ? normalizeEmail(named) : undefined;
    if (!identity) return `anon:${addressBlockOf(request)}`;

    return pseudonymise('rate-limit', identity);
};

/**
 * A budget's own {@link RateLimitInfo} off `request`, under the name its `requestPropertyName`
 * chose — `undefined` when the limiter never ran. A budget keeps counting through a Redis outage,
 * so a gate reads the fallback's numbers; a gate must still treat `undefined` as "not yet", never
 * as the reason a request fails.
 *
 * @param property - the budget's own `requestPropertyName`
 */
export const rateLimitInfoOf = (request: Request, property: string): RateLimitInfo | undefined =>
    (request as Request & Record<string, RateLimitInfo | undefined>)[property];

/**
 * How many hits a budget had on record BEFORE this request. express-rate-limit increments before
 * the handler runs (then refunds a success), so `used` already counts the request being gated:
 * read raw, a gate would arm one hit early. Every "failures on record" gate reads it here, once.
 *
 * @param info - a budget's own info, from {@link rateLimitInfoOf}
 */
export const priorHits = (info: RateLimitInfo): number => info.used - 1;

/**
 * The caller's address, WIDENED to the block it belongs to: an IPv4 /24, an IPv6 /48 — the
 * coarser partner of the library's own default key, which masks IPv6 to a /56 (so on both families
 * the block is the wider bucket). RIPE-690 hands a business end site a /48 and a residential one a
 * /56. A residential-proxy pool, or one IPv6 customer's allocation, holds far more addresses than
 * any budget expects, so bucketing on the single address lets either look like an unbounded number
 * of callers.
 *
 * `ipKeyGenerator` runs FIRST because Node listens dual-stack, so a plain IPv4 caller arrives as
 * `::ffff:a.b.c.d`. The helper unmaps that form (to the bare IPv4 address) and masks a genuine
 * IPv6 address to its /48. Only then is an IPv4 result masked to its /24 by hand — the library has
 * no IPv4 block helper. Branching on `isIPv4(ip)` before the helper would send the mapped form
 * past the mask, one bucket per address.
 * https://express-rate-limit.mintlify.app/reference/ipv6
 *
 * Shared machinery, same reasoning as {@link identityOf}: reused by every module's own
 * address-block budget, and by any keying function that needs a fallback for a caller supplying
 * no identifying value of its own.
 *
 * @see docs/understand/security.md#the-rate-limit-budgets
 */
export const addressBlockOf = (request: Request): string => {
    const { ip } = request;
    if (!ip) return 'unknown';
    // 48: the IPv6 prefix length kept. An IPv4 input is returned as is, an `::ffff:` one unmapped.
    const key = ipKeyGenerator(ip, 48);
    return isIPv4(key) ? `${key.split('.').slice(0, 3).join('.')}.0/24` : key;
};

/** This file's own budget: the global browsing brake, mounted in `src/app.ts`. */
const GLOBAL_RATE_LIMIT_BUDGET: RateLimitBudget = {
    ...infrastructureRateLimitData.global,
    keyedBy: KEYED_BY_ADDRESS,
    /**
     * Refund, not skip: the key is only known after `getAuth`, which runs after this limiter, and a
     * `Bearer sk_` header alone must not buy an exemption. "Successful" here means "an `sk_` key
     * resolved" — it says nothing about the status code. A personal token is never refunded: it
     * acts for its owner and shares the owner's address, so a refund per token would hand one
     * address a fresh budget for every token it holds.
     */
    skipSuccessfulRequests: true,
    requestWasSuccessful: (request) => request.credentialKind === 'api_key',
    /**
     * `GET /livez` and `GET /readyz` are an orchestrator's own probes, on a fixed interval — see
     * `RateLimitBudget.skip`.
     */
    skip: (request) =>
        request.method === 'GET' && (request.path === '/livez' || request.path === '/readyz')
};

/**
 * The burst brake: requests per address per window, across the whole surface.
 *
 * Mounted globally in `src/app.ts` rather than per route, so a request that matches no route counts
 * too. An `OPTIONS` never reaches it (`answerOptions` in `app/security.ts` ends it earlier), nor
 * does a served static file — see {@link GLOBAL_RATE_LIMIT_BUDGET}.
 */
export const rateLimiter: RequestHandler = buildRateLimiter(GLOBAL_RATE_LIMIT_BUDGET);

/** This file's own budget: `apiKeyLimiter`, run from inside `getAuth`'s credential branch, for a key and a token alike. */
const API_KEY_RATE_LIMIT_BUDGET: RateLimitBudget = {
    ...infrastructureRateLimitData.apiKey,
    keyedBy: 'the api-key or personal-token credential',
    /**
     * `request.credentialId` is always present when this runs — `getAuth` only calls it after a
     * credential has resolved — so the `!` is safe, not a suppression. A token has its own bucket
     * beside its owner's other tokens.
     */
    keyGenerator: (request) => request.credentialId!
};

/**
 * The budget for a request authenticated via an api-key or a personal token. Run directly from `getAuth`'s credential
 * branch (`@kernel/middlewares/authorizations`) rather than mounted on any one route, so every
 * route reached through `getAuth` gets it for free. Layers on top of the global brake, never in
 * place of it — see {@link API_KEY_RATE_LIMIT_BUDGET}.
 */
export const apiKeyLimiter: RequestHandler = buildRateLimiter(API_KEY_RATE_LIMIT_BUDGET);

/**
 * `keyedBy` label for a budget bucketed on whoever `getAuth` resolved: the api-key credential,
 * else the authenticated account (a personal token spends its owner's), else the address block.
 */
export const KEYED_BY_CREDENTIAL_OR_ACCOUNT =
    "the api-key credential, else the authenticated account (a personal token spends its owner's; falls back to address block when neither resolved)";

/**
 * The key-or-account budget's `keyGenerator`. Every caller who reaches such a route has already
 * been resolved by the router-wide `getAuth`, so the budget counts the one who is acting: an
 * address key would reset per IP for a stolen session, and make staff behind one office NAT share
 * a single allowance. A key counts on its own bucket, not its owner's, so two keys of one owner
 * (and the owner's session) each keep a bucket. A personal token IS its owner, so it spends the
 * owner's bucket, the one their session uses: tokens never multiply an upload or a note write.
 *
 * @param request - the request, after `getAuth`
 */
const credentialOrAccountOf = (request: Request): string => {
    if (request.credentialKind === 'api_key' && request.credentialId)
        return `key:${request.credentialId}`;
    if (request.authContext) return `account:${request.authContext.id}`;
    return addressBlockOf(request);
};

/**
 * The two fields every key-or-account budget carries, spread into the budget like
 * {@link ACCOUNT_KEYING}: for routes an api-key may call, where `accountIdOf` has no account to read.
 */
export const CREDENTIAL_OR_ACCOUNT_KEYING = {
    keyedBy: KEYED_BY_CREDENTIAL_OR_ACCOUNT,
    keyGenerator: credentialOrAccountOf
} as const;

/** This file's own budget: `uploadLimiter`, shared by every module whose routes accept an image upload. */
const UPLOAD_RATE_LIMIT_BUDGET: RateLimitBudget = {
    ...infrastructureRateLimitData.uploads,
    ...CREDENTIAL_OR_ACCOUNT_KEYING
};

/**
 * The budget for routes that accept an image upload — mounted by more than one module, which is
 * why it lives here rather than on any one of their manifests. See {@link UPLOAD_RATE_LIMIT_BUDGET}.
 */
export const uploadLimiter: RequestHandler = buildRateLimiter(UPLOAD_RATE_LIMIT_BUDGET);

/**
 * This file's own {@link RateLimitBudget}s — the three declared just above, combined with every
 * module's `AppModule.rateLimits` (`resolveRateLimits` in `@kernel/registry`) by the docs
 * generator and `tests/cross-cutting/rate-limit-budgets.test.ts` for the complete list.
 */
export const INFRASTRUCTURE_RATE_LIMITS: readonly RateLimitBudget[] = [
    GLOBAL_RATE_LIMIT_BUDGET,
    API_KEY_RATE_LIMIT_BUDGET,
    UPLOAD_RATE_LIMIT_BUDGET
];
