/**
 * @module
 * Express guards built on `kernel/authentication.ts`'s resolver: `getAuth` populates
 * `request.authContext` when a token is present, `isAuth` rejects when it is missing,
 * `requirePermission` rejects when the caller's role does not hold a given rule,
 * `requirePermissionViaCookie` is the SSE-only variant that authenticates by session cookie
 * instead of an `Authorization` header (in `cookie` session mode `getAuth` takes the cookie too), and `requireFreshAuth`/`requireFreshAuthWhen` gate an
 * already-authenticated caller on HOW RECENTLY they proved it. Every rejection from the
 * identity guards is audited before the response is sent, so a denied request always leaves a
 * trail.
 *
 * A guard takes an ACTION AND A SUBJECT, never a role name. A role is data a deployment may edit; a rule
 * is code, declared beside the routes that check it, and `assertDeclared` refuses one no module
 * owns — so a typo in a mount is a boot failure rather than a route nobody can reach.
 *
 * @see docs/understand/security.md#where-token-verification-happens
 * @see docs/understand/authorization.md#the-model
 */

import type { Request, Response, NextFunction } from 'express';
import {
    resolveBearer,
    resolveCookie,
    watchCookie,
    clearDeadSessionCookie,
    resolveCredential,
    cookieAuthenticatesRequests,
    bearerCredentialKindOf,
    type Resolution,
    type ResolveMissReason
} from '@kernel/authentication';
import { holds } from '@kernel/ability';
import { bearerOf, readSessionCookie } from '@kernel/cookies';
import {
    assertDeclared,
    callerForSubject,
    callerInScope,
    ruleId,
    staffRoleWithheld,
    type ActionOn,
    type PermissionSubject,
    type StepUpTier
} from '@kernel/permissions';
import { t } from '@infrastructure/i18n';
import { logger } from '@infrastructure/adapters/logger';
import { rejectResponse, type ResponseErrorItem } from '@infrastructure/http/response';
import { ERROR_CODES, type ErrorCode } from '@api/error-codes';
import { OPERATION_ROUTES } from '@api/operation-routes';
import { callerContextOf } from '@infrastructure/http/request';
import { apiKeyLimiter } from '@infrastructure/http/middlewares/rate-limit';
import { requireAllowedOrigin } from '@infrastructure/http/middlewares/origin';
import {
    recordAudit,
    recordAuditLine,
    coreAuditActions,
    buildAuditEvent
} from '@infrastructure/observability/audit';
import {
    recordSecurityEvent,
    staleCredentialsTotal,
    type SecurityEventAction
} from '@infrastructure/observability/security-events';
import { reauthWindowSeconds } from '@kernel/config';
import type {
    AuthContext,
    AuthorizationScope,
    CallerContext,
    CredentialKind,
    ResolveOptions
} from '@types';

/**
 * The `errors[].code` locale key follows one rule everywhere in this codebase: `FORBIDDEN` reads
 * `generic.error-forbidden`, `EMAIL_NOT_VERIFIED` reads `generic.error-email-not-verified`. One
 * rule for both `requirePermission`'s own default and a rule's `deniedCode` override
 * (`PermissionRule.deniedCode`, `kernel/permissions.ts`), so a new override needs nothing added to
 * `locales/*.json` beyond the matching key.
 */
const errorLocaleKeyFor = (code: string): string =>
    `generic.error-${code.toLowerCase().replaceAll('_', '-')}`;

/**
 * A refusal's fields with the route and the method added to every one of them here rather than at
 * each call site — a refusal nobody can locate is half a record.
 */
const refusalFields = (
    request: Request,
    fields: Omit<Parameters<typeof buildAuditEvent>[1], 'outcome'>
): Parameters<typeof buildAuditEvent>[1] => ({
    ...fields,
    outcome: 'failure',
    metadata: { route: request.path, method: request.method, ...fields.metadata }
});

/**
 * Record a refusal before answering it, so a denied request always leaves a trail: a log line and
 * a stored row.
 */
const auditRefusal = (
    request: Request,
    fields: Omit<Parameters<typeof buildAuditEvent>[1], 'outcome'>
): void => recordAudit(callerContextOf(request), refusalFields(request, fields));

/**
 * Log a refusal that is routine, without storing it: a request with no credential, or a stale one.
 * Anyone can send these at any rate and a customer's expired tab sends them every few minutes, so
 * a row each would be a write the caller chooses. The line carries the same fields (route, method,
 * IP, kind, reason) and never the credential itself.
 *
 * @param request - for the route and method
 * @param context - the caller context the line is logged in
 * @param fields - the audit fields of the refusal
 */
const logRefusal = (
    request: Request,
    context: CallerContext,
    fields: Omit<Parameters<typeof buildAuditEvent>[1], 'outcome'>
): void => recordAuditLine(context, refusalFields(request, fields));

/**
 * The attack a refusal names, or `undefined` when a customer plausibly holds the credential.
 * A bad signature and a malformed value are forgeries; a revoked `sk_` key is a retired secret
 * still in circulation. An expired or revoked session JWT is only a stale tab, and so is a
 * `suspended` key: its owner's ban may be lifted, so it is a counter and a line. A personal token
 * is revoked by its owner as routine and anyone could fill the trail with one, so a revoked or
 * expired one is a counter and a line too, never a stored row.
 */
const securityActionFor = (
    kind: CredentialKind,
    reason: ResolveMissReason
): SecurityEventAction | undefined => {
    if (reason === 'invalid_signature') return coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE;
    if (reason === 'malformed') return coreAuditActions.SECURITY_TOKEN_MALFORMED;
    if (reason === 'revoked' && kind === 'api_key')
        return coreAuditActions.SECURITY_API_KEY_REVOKED;
    return undefined;
};

/**
 * Count a credential the resolver refused, and log it. Where it names an attack it is also
 * audited as a row; a stale one (an expired or revoked session, an idle one) is a counter and a
 * log line only.
 *
 * @param request - the refused request, for the audit trail
 * @param kind - which credential family was presented
 * @param miss - what the resolver answered; its `credentialId`, when it names the key, rides in
 *   the audit context of the line or row (never on `request`, which would key a limiter on it)
 */
const noteMiss = (
    request: Request,
    kind: CredentialKind,
    miss: Extract<Resolution<unknown>, { miss: ResolveMissReason }>
): void => {
    const { miss: reason, credentialId } = miss;
    // One line per refused credential: the 401 that follows must not log it again.
    request.refusalLogged = true;
    const action = securityActionFor(kind, reason);
    // Only when present: an explicit `undefined` would replace the field `callerContextOf` set
    // (`buildAuditEvent` reads it with `??`).
    const context: CallerContext = {
        ...callerContextOf(request),
        ...(credentialId && { actorCredentialId: credentialId })
    };
    if (!action) {
        staleCredentialsTotal.inc({ kind, reason });
        logRefusal(request, context, {
            action: coreAuditActions.SECURITY_UNAUTHORIZED,
            actorUserId: 'anonymous',
            actorRole: 'anonymous',
            metadata: { kind, reason }
        });
        return;
    }
    recordSecurityEvent(context, action, {
        kind,
        route: request.path,
        method: request.method
    });
};

/**
 * Pull the bearer token out of the `Authorization` header, if any.
 *
 * @param request - the incoming request
 * @returns the token, or `undefined` when the header is absent or does not use the `Bearer` scheme
 */
export const getTokenBearer = (request: Request) => bearerOf(request.header('Authorization'));

/**
 * Put a resolved caller on the request, and say how it was authenticated.
 *
 * @param request - populated with `authContext`, `caller`, `sessionVia` and `credentialKind`
 * @param user - what the resolver answered
 * @param via - which credential carried the session: the header, or the cookie
 */
const applySession = (
    request: Request,
    user: NonNullable<Request['authContext']>,
    via: 'bearer' | 'cookie'
): void => {
    request.authContext = {
        id: user.id,
        email: user.email,
        username: user.username,
        roles: user.roles,
        tenantId: user.tenantId,
        imageUrl: user.imageUrl,
        authTime: user.authTime,
        amr: user.amr,
        twoFactorArmed: user.twoFactorArmed,
        authenticatorArmed: user.authenticatorArmed,
        verified: user.verified,
        analyticsConsent: user.analyticsConsent,
        sessionClock: user.sessionClock,
        sessionEpoch: user.sessionEpoch
    };
    request.sessionVia = via;
    request.credentialKind = 'session';
    // Resolved once, here, so nothing below turns two role names into keys again.
    request.caller = callerInScope(request.authContext, 'tenant');
};

/**
 * What this request tells the resolver beyond its credential: a client marks a poll or a
 * keep-alive `Session-Passive: true` so it is not counted as the person acting. The header can
 * only ever make a session look MORE idle, so there is nothing to forge.
 */
const resolveOptionsOf = (request: Request): ResolveOptions => ({
    passive: request.header('Session-Passive') === 'true'
});

/**
 * Resolve a session credential, then continue. The miss, the "nobody" and the outage are told
 * apart exactly as the port documents.
 *
 * @param request - populated on success
 * @param next - called once, with the error for any failure resolving the credential
 * @param resolution - the resolver's promise for the presented credential
 * @param via - which credential carried it
 * @param onMiss - runs when the credential was refused, after the miss is counted
 * @param refuseDead - answers the request itself for a credential that names nobody (a miss, or a
 *   user who is gone); `true` means it did, so the request goes no further
 */
const continueWithSession = (
    request: Request,
    next: NextFunction,
    resolution: ReturnType<typeof resolveBearer>,
    via: 'bearer' | 'cookie',
    onMiss?: () => void,
    refuseDead?: () => boolean
): void => {
    resolution
        .then((resolved) => {
            if ('miss' in resolved) {
                noteMiss(request, 'session', resolved);
                // The 401 that follows tells this person their session ended for inactivity.
                if (resolved.miss === 'idle') request.sessionIdle = true;
                onMiss?.();
            }
            const user = 'ok' in resolved ? resolved.ok : undefined;
            if (user) applySession(request, user, via);
            else if (refuseDead?.()) return;
            next();
        })
        .catch(next);
};

/**
 * Whether the contract says this operation reads no sign-in at all (`security: []`: login,
 * refresh, signup, password reset, …). Read from the generated route table, so a new open
 * operation is exempt the moment its contract says so. A request no contract operation matches
 * is not one.
 *
 * @param request - judged by its method and full path
 */
const takesNoSignIn = (request: Request): boolean => {
    const method = request.method === 'HEAD' ? 'GET' : request.method;
    const full = request.baseUrl + request.path;
    const path = full.length > 1 ? full.replace(/\/$/, '') : full;
    // The table is fewest-parameters-first, so a literal path wins over `/{id}` as it does in OAS.
    const operation = OPERATION_ROUTES.find(
        (route) => route.methods.includes(method) && route.pattern.test(path)
    );
    return operation?.securityOpenMethods.includes(method) ?? false;
};

/**
 * The 401 for a bearer that names no live session (expired, revoked, malformed, idle, or its user
 * gone). A bearer is a credential somebody chose to present, so a bad one is told so — RFC 6750
 * §3.1, as {@link refuseInvalidCredential} does for a key or a token — and the client can refresh and retry,
 * instead of the page quietly answering as a guest. An idle staff session answers `SESSION_IDLE`.
 * An operation that takes no sign-in is not refused.
 * https://www.rfc-editor.org/rfc/rfc6750#section-3.1
 *
 * @param request - judged by its operation
 * @param response - answered 401 here
 * @returns whether it answered
 */
const refuseDeadBearer = (request: Request, response: Response): boolean => {
    if (takesNoSignIn(request)) return false;
    response.setHeader('WWW-Authenticate', 'Bearer error="invalid_token"');
    /**
     * Not `refuseUnauthenticated`: `noteMiss` already counted and logged this one (and, for a
     * forged token, stored it), and a token that merely expired every few minutes must not flood
     * the trail.
     */
    rejectResponse(
        response,
        401,
        request.sessionIdle
            ? [{ code: ERROR_CODES.SESSION_IDLE, message: t('account.session-idle') }]
            : cookieUnauthorizedErrors()
    );
    return true;
};

/**
 * The cookie path of {@link getAuth}: with no `Authorization` header, a deployment whose session
 * lives in a cookie resolves the caller from it, on every route.
 *
 * A cookie rides along on a request the user never meant to make, so an UNSAFE method that a
 * cookie would authenticate must name an allowed `Origin` first (the CSRF check, on top of
 * `SameSite=Lax`). The check sits here, in the one place any route's caller is resolved, so no
 * route can be added that a cookie reaches and the check does not.
 *
 * @param request - populated when the cookie names a live session
 * @param response - answered 403 when an unsafe request names a foreign origin
 * @param next - called once, with the error for any failure resolving the cookie
 */
const continueWithCookie = (request: Request, response: Response, next: NextFunction): void => {
    const cookieToken = cookieAuthenticatesRequests() ? readSessionCookie(request) : undefined;
    if (!cookieToken) {
        next();
        return;
    }

    const resolveFromCookie = (): void => {
        /**
         * A cookie the resolver refuses can never work again (another mode's, revoked from
         * another device, expired): clearing it saves the lookup on every request after this one.
         */
        continueWithSession(
            request,
            next,
            resolveCookie(cookieToken, resolveOptionsOf(request)),
            'cookie',
            () => {
                clearDeadSessionCookie(response);
            }
        );
    };

    if (SAFE_METHODS.has(request.method)) resolveFromCookie();
    else requireAllowedOrigin(request, response, resolveFromCookie);
};

/** Methods that change nothing, so a cookie riding along on one needs no origin check. */
const SAFE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * The 401 for an `sk_...` key or a `pat_...` token that does not resolve (unknown, revoked,
 * expired, its owner banned). A credential is something somebody chose to present, so a bad one is
 * told so — as GitHub and Stripe do — instead of quietly browsing as anonymous. `WWW-Authenticate`
 * per RFC 6750 §3.1. https://www.rfc-editor.org/rfc/rfc6750#section-3.1
 *
 * @param response - answered here
 */
const refuseInvalidCredential = (response: Response): void => {
    response.setHeader('WWW-Authenticate', 'Bearer error="invalid_token"');
    rejectResponse(response, 401, cookieUnauthorizedErrors());
};

/**
 * Resolve `request.authContext` from a session credential when one is present, then continue. This
 * sits in front of routes that work for both anonymous and authenticated callers.
 *
 * Credential: `Authorization: Bearer` first — an access token or a `ses_…` session id. With no
 *             header, the session cookie, in a deployment whose sessions live in one.
 * No caller:  no credential at all leaves `authContext` unset — `isAuth`/`requirePermission` are
 *             what gate a route. A cookie that names no session does the same.
 * Bad bearer:  an invalid, expired, revoked or idle bearer, or one naming a user who no longer
 *             exists, is refused with 401 `invalid_token` (`SESSION_IDLE` when idle) — except on
 *             an operation whose contract says `security: []`. A build with no sign-in module
 *             has no sessions, so every bearer is bad there.
 * Failure:    any failure resolving a credential or a session goes to `next(error)`; only a miss
 *             proceeds anonymous. The global handler answers 503 for an outage
 *             (RFC 9110 §15.5.4; see `infrastructure/http/errors.ts#isInfrastructureError`), 500
 *             for anything else, and logs it — never "your credentials are wrong" (§15.5.2).
 * Credential: `sk_...` or `pat_...` (resolved by a credential module when one is present) that does
 *             not resolve is refused here with a 401 and `WWW-Authenticate: Bearer error="invalid_token"`;
 *             a valid one also gets `apiKeyLimiter`'s 429 for one over its own request budget.
 *
 * Kind:       the only writer of `request.credentialKind`, which every guard below reads.
 *
 * @param request - populated with `authContext` and `credentialKind: 'session'` (a session), `caller`/`credentialId`
 *   and `credentialKind: 'api_key'` (a key), or the owner's `authContext` capped by the token's rules and
 *   `credentialKind: 'personal_token'` (a personal token) on success
 * @param response - answers 429 on the credential path's own rate limit, 403 on a cookie-authenticated
 *   unsafe request from a foreign origin
 * @param next - called once on every path but a refused request — with the error for any failure
 *   resolving the credential or session, otherwise with none
 */
export const getAuth = (request: Request, response: Response, next: NextFunction) => {
    /**
     * In cookie mode the session cookie picks the caller, so a cache must key on it too; in jwt
     * mode the cookie is not read here. `Authorization` is named by `setCache`/`privateNoCache`.
     * https://www.rfc-editor.org/rfc/rfc9110.html#section-12.5.5
     */
    if (cookieAuthenticatesRequests()) response.vary('Cookie');

    /**
     * Two modules can share a URL prefix (e.g. two modules both under `/account`),
     * each mounting this guard on its own router. An unmatched request in the first router falls
     * through Express to the second, which would otherwise redo the verify / user read /
     * membership read — and spend a second unit of a credential caller's request budget — for work
     * already done. A caller already resolved (session, API key or personal token) is left exactly as-is.
     */
    if (request.authContext ?? request.caller) {
        next();
        return;
    }

    const token = getTokenBearer(request);

    if (!token) {
        continueWithCookie(request, response, next);
        return;
    }

    /**
     * Checked before any session resolution is attempted: a JWT is always base64url of `{"alg"`
     * (`eyJ...`), so the prefixes can never collide, and this skips a wasted parse attempt on an
     * opaque token. See `API_KEY_TOKEN_PREFIX`'s own doc comment, and `PERSONAL_TOKEN_PREFIX`.
     */
    const kind = bearerCredentialKindOf(token);
    if (kind) {
        resolveCredential(kind, token)
            .then((resolution) => {
                if ('miss' in resolution) {
                    noteMiss(request, kind, resolution);
                    refuseInvalidCredential(response);
                    return;
                }
                const resolved = resolution.ok;
                if (resolved.kind === 'api_key') {
                    request.caller = resolved.caller;
                } else {
                    /**
                     * A token acts as its owner and never counts as a fresh login: no `authTime`,
                     * no proof method. `callerInScope` caps the owner's rules to the token's.
                     */
                    request.authContext = {
                        ...resolved.owner,
                        authTime: 0,
                        amr: [],
                        tokenRules: resolved.permissions,
                        // The owner's context may carry a session's epoch: a token is no session.
                        sessionEpoch: undefined
                    };
                    request.caller = callerInScope(request.authContext, 'tenant');
                }
                request.credentialId = resolved.credentialId;
                request.credentialKind = resolved.kind;
                apiKeyLimiter(request, response, next);
            })
            .catch(next);
        return;
    }

    continueWithSession(
        request,
        next,
        resolveBearer(token, resolveOptionsOf(request)),
        'bearer',
        undefined,
        () => refuseDeadBearer(request, response)
    );
};

/**
 * The 401 the identity guards answer with. Logged before rejecting, and not stored: the request
 * carried no usable credential, which is routine and costs the caller nothing to repeat. A request
 * whose credential {@link noteMiss} already logged (stale, forged) is not logged again.
 */
const refuseUnauthenticated = (
    request: Request,
    response: Response,
    errors: ResponseErrorItem[] = []
): void => {
    if (!request.refusalLogged) {
        logRefusal(request, callerContextOf(request), {
            action: coreAuditActions.SECURITY_UNAUTHORIZED,
            actorUserId: 'anonymous',
            actorRole: 'anonymous',
            metadata: { reason: 'not_authenticated' }
        });
    }
    rejectResponse(
        response,
        401,
        request.sessionIdle && errors.length === 0
            ? [{ code: ERROR_CODES.SESSION_IDLE, message: t('account.session-idle') }]
            : errors
    );
};

/** The 401 body the cookie guard answers with. */
const cookieUnauthorizedErrors = (): ResponseErrorItem[] => [
    { code: 'UNAUTHORIZED', message: t('generic.error-unauthorized') }
];

/**
 * Whether `getAuth` resolved a human SESSION — by bearer header, or by cookie in a deployment whose
 * sessions live in one.
 *
 * `credentialKind` is what says so, and `authContext` alone does not: {@link requirePermissionViaCookie}
 * writes `authContext` from the session cookie for the one route a browser cannot send a header
 * on, and a personal token carries its owner's `authContext` too. In `jwt` mode that cookie must
 * not become a second way to hold a session on every route that checks for one, including ones
 * never built to accept it — so the kind is set only by `getAuth`, and only for a credential the
 * deployment accepts on ordinary routes. A request with no kind is never a session.
 *
 * @param request - read, never mutated
 * @returns whether this request carries a session `getAuth` accepted
 */
const hasSession = (request: Request): boolean => request.credentialKind === 'session';

/**
 * Whether `getAuth` resolved an `sk_...` key or a `pat_...` token rather than a human session.
 *
 * `caller`'s own presence cannot tell the two apart: {@link requirePermissionViaCookie} sets it
 * too, alongside `authContext`. The kind is the one field only `getAuth` ever writes — see its own
 * doc comment in `globals.d.ts`.
 *
 * @param request - read, never mutated
 * @returns whether this request carries a resolved credential
 */
const isCredentialCaller = (request: Request): boolean =>
    request.credentialKind === 'api_key' || request.credentialKind === 'personal_token';

/**
 * Reject with 401 unless `getAuth` resolved a human SESSION onto the request.
 *
 * Session only, deliberately. An `sk_...` key resolves to `request.caller` and no `authContext`,
 * and a `pat_...` token to its owner's `authContext` with no fresh login, so both are refused here
 * — which is the right answer for every route whose subject is the caller's own session state
 * (their account, cart or sessions). A machine credential has no sessions and no second factor,
 * and the controllers behind these routes say so in their types: they read
 * `request.authContext!.id`, an assertion that is sound precisely BECAUSE this guard admits
 * nothing else.
 *
 * A route whose subject is data rather than the caller's session mounts
 * {@link isAuthOrCredential} instead, including rows the caller owns: a key acts as itself, its
 * `caller.id` is its own id, so an own-rows condition narrows it to the rows it owns.
 *
 * @see docs/understand/security.md#machine-to-machine-credentials
 * @param request - must already carry `credentialKind`, set upstream by `getAuth`
 * @param response - answered 401 when no bearer-authenticated session was resolved
 * @param next - called only once a session is confirmed present
 */
export const isAuth = (request: Request, response: Response, next: NextFunction) => {
    if (!hasSession(request)) {
        refuseUnauthenticated(request, response);
        return;
    }

    next();
};

/**
 * {@link isAuth} for a route a PERSONAL TOKEN may also reach: rejects with 401 unless `getAuth`
 * resolved a human session or a `pat_...` token. An `sk_...` key gets the same 401 as with no login.
 *
 * A token is its owner under the owner's current rights, so an own-rows route can answer it, and
 * `request.authContext!` stays sound behind this guard because a token carries its owner's context.
 *
 * @see docs/understand/security.md#machine-to-machine-credentials
 * @param request - must already carry `credentialKind`, set upstream by `getAuth`
 * @param response - answered 401 when neither was resolved
 * @param next - called once either is confirmed present
 */
export const isAuthOrOwnerToken = (request: Request, response: Response, next: NextFunction) => {
    if (!hasSession(request) && request.credentialKind !== 'personal_token') {
        refuseUnauthenticated(request, response);
        return;
    }

    next();
};

/**
 * {@link isAuth} for a route any credential may also reach: rejects with 401 unless `getAuth`
 * resolved a human session (a genuine bearer one, same as {@link isAuth}), an `sk_...` key or a
 * `pat_...` token.
 *
 * Why more than one guard, where to mount each, and how both halves of that decision are kept honest
 * is the linked page's.
 *
 * @see docs/understand/security.md#machine-to-machine-credentials
 * @param request - must already carry `credentialKind`, set upstream by `getAuth`
 * @param response - answered 401 when none was resolved
 * @param next - called once any is confirmed present
 */
export const isAuthOrCredential = (request: Request, response: Response, next: NextFunction) => {
    if (!hasSession(request) && !isCredentialCaller(request)) {
        refuseUnauthenticated(request, response);
        return;
    }

    next();
};

/**
 * Did this caller prove themselves recently enough for the tier?
 *
 * Reads `authTime`, which is carried from the token's own `auth_time` claim and never derived
 * here. `0` — a token minted before the claim existed — reads as infinitely old, which is the
 * fail-closed direction: a pre-existing session is asked to re-authenticate at its first
 * high-risk action rather than being treated as freshly authenticated.
 */
const provedRecentlyEnough = (request: Request, tier: StepUpTier): boolean =>
    Math.floor(Date.now() / 1000) - (request.authContext?.authTime ?? 0) <=
    reauthWindowSeconds(tier);

/**
 * Answer the step-up challenge — 401, not 403, and the status names the client's next move.
 *
 * Both dialects, as `requireFreshAuth` sends them: `WWW-Authenticate` for anything that speaks
 * OAuth, and this app's own `errors[].code` envelope for its own clients, which read the code and
 * never the header.
 */
const challengeForFreshAuth = (
    response: Response,
    maxAgeSeconds: number,
    methods: readonly string[] = []
): void => {
    response.setHeader(
        'WWW-Authenticate',
        `Bearer error="insufficient_user_authentication", max_age=${maxAgeSeconds}`
    );
    rejectResponse(response, 401, [
        {
            code: ERROR_CODES.REAUTH_REQUIRED,
            message: t('generic.error-reauth-required'),
            /**
             * `methods` names what the re-authentication must PROVE beyond recency (RFC 9470 asks
             * the same of `acr_values`); absent when the route asks for nothing but a fresh login.
             */
            details: { maxAge: maxAgeSeconds, ...(methods.length > 0 && { methods }) }
        }
    ]);
};

/**
 * The 403 for any credential that is not a session, on a step that wants a fresh login. A key or a
 * token cannot re-authenticate (nobody types a password into one), so it is refused as forbidden,
 * not challenged: a 401 would tell it to authenticate again, which it cannot do.
 *
 * @param request - for the audit row
 * @param response - answered 403 here
 * @param tier - the tier the rule or guard asked for
 * @param scope - the scope the audit row names; the guard's own default when absent
 */
const refuseCredentialStepUp = (
    request: Request,
    response: Response,
    tier: StepUpTier,
    scope?: AuthorizationScope
): void => {
    auditRefusal(request, {
        action: coreAuditActions.SECURITY_FORBIDDEN,
        ...(scope && { actorScope: scope }),
        metadata: { reason: 'credential_cannot_step_up', tier }
    });
    rejectResponse(response, 403, [
        { code: ERROR_CODES.FORBIDDEN, message: t(errorLocaleKeyFor(ERROR_CODES.FORBIDDEN)) }
    ]);
};

/**
 * Would this session hold the rule if its authenticator app were armed — what tells "enrol to use
 * your staff tools" from a plain refusal. Asked only after the rule check failed, and only of a
 * session whose staff role is withheld, so it hands a person nothing they had not earned.
 *
 * @param context - the resolved session
 * @param action - the action the guard asks for
 * @param subject - the subject it asks about
 */
const wouldHoldOnceEnrolled = <TSubject extends PermissionSubject>(
    context: AuthContext,
    action: ActionOn<TSubject>,
    subject: TSubject
): boolean =>
    staffRoleWithheld(context) &&
    holds(callerForSubject({ ...context, authenticatorArmed: true }, subject), action, subject);

/**
 * Reject with 403 unless the resolved caller holds a rule for `action` on `subject`. MUST run
 * after `isAuth`.
 *
 * The rule is checked against the declared set at MOUNT time, not at request time: a route
 * guarded by a rule no module owns would otherwise answer 403 to everyone and look like a
 * permissions problem for as long as nobody tried it.
 *
 * @param action - the action this route requires, e.g. `readAll`. A STAFF door asks the staff
 *   action (`readAll`, `updateAll`, `deleteAll`), never the plain one: an account may hold the own-rows `read:Note`,
 *   and that must not open `readAll:Note`'s staff list.
 * @param subject - the CASL subject the action is taken on, e.g. `Note`
 * @throws Error at mount time when no module declares a rule for the pair
 */
export const requirePermission = <TSubject extends PermissionSubject>(
    action: ActionOn<TSubject>,
    subject: TSubject
) => {
    const declared = assertDeclared(action, subject);
    const permission = ruleId(action, subject);
    /**
     * The one place this guard's own scope is known — everything it audits below states it
     * explicitly, because `buildAuditEvent`'s default (`context.caller.scope`) is always
     * `'tenant'` and would misreport every platform-rule refusal as a tenant one.
     */
    const { scope } = declared;
    /**
     * `FORBIDDEN` unless the rule names its own — see `PermissionRule.deniedCode`'s docblock.
     * `deniedCode` is a plain `string` on `PermissionRule` (not `ErrorCode`) so that
     * `kernel/permissions.ts` never needs the generated catalogue at boot; the cast is safe
     * because `tests/cross-cutting/authorization-keys.test.ts` proves every declared `deniedCode`
     * is a real one.
     */
    const deniedCode = (declared.deniedCode as ErrorCode | undefined) ?? ERROR_CODES.FORBIDDEN;
    const deniedMessageKey = errorLocaleKeyFor(deniedCode);

    /**
     * Named, not anonymous: `tests/cross-cutting/write-routes-are-guarded.test.ts` and each
     * module's route sweep identify a guard by its function name, and a factory that returns an
     * arrow makes every mount read as unguarded.
     */
    function requirePermissionGuard(request: Request, response: Response, next: NextFunction) {
        /**
         * No credentials at all — 401, not 403. Unreachable through the current routes, which all
         * mount `isAuth` first; it guards a future mount that forgets. Two paths resolve a
         * caller: `authContext` (a human session, or a personal token's owner) or `caller` alone (an
         * api-key — see `getAuth`'s credential branch); neither present is genuinely unauthenticated.
         *
         * @see docs/understand/security.md#_401-or-403-and-why-the-guards-agree
         */
        if (!request.authContext && !request.caller) {
            logRefusal(request, callerContextOf(request), {
                action: coreAuditActions.SECURITY_UNAUTHORIZED,
                actorUserId: 'anonymous',
                actorRole: 'anonymous',
                actorScope: scope,
                metadata: { reason: 'not_authenticated' }
            });
            rejectResponse(response, 401);
            return;
        }

        /**
         * A key or a token is tenant-scoped by construction and can never satisfy a platform rule,
         * even a token whose owner is an operator. Refused here, distinctly from a missing
         * permission, rather than left to fall through to `holds` for the same 403 — the audit
         * trail should say WHY, not just that the check failed. A request with no kind is refused
         * too: only `getAuth` says a session is one.
         */
        if (request.credentialKind !== 'session' && scope === 'platform') {
            auditRefusal(request, {
                action: coreAuditActions.SECURITY_FORBIDDEN,
                actorScope: scope,
                metadata: { reason: 'credential_wrong_scope', permission }
            });
            rejectResponse(response, 403);
            return;
        }

        /**
         * The guard asks the rules, so a route and a query agree by construction: both read the
         * same ones. It asks about the ACTION and SUBJECT rather than about the row, because a
         * route guard runs before anything is fetched — which is the whole point of keeping the
         * row restriction in the read instead.
         *
         * `authContext` re-derives the caller PER SUBJECT, because a human may hold both a tenant
         * and a platform role and the subject being checked is what decides which
         * (`callerForSubject`'s own docblock); a personal token's context carries its rules, so the
         * owner cap applies on every rebuild. An api-key's caller has no such ambiguity —
         * tenant-scoped only — and is already fixed at credential-resolve time, so it is used as-is.
         *
         * `!` is safe, not a suppression: the guard above returned for "neither present", so
         * reaching here with no `authContext` guarantees `request.caller` is set — a fact the
         * compiler cannot follow across the earlier `if`s and their side-effecting calls.
         */
        const caller = request.authContext
            ? callerForSubject(request.authContext, subject)
            : request.caller!;
        const allowed = holds(caller, action, subject);

        /**
         * Step-up is asked AFTER the rule check, and the order is the argument: telling somebody
         * to re-authenticate for an action they could never take either way hands them a fact
         * about the permission model they had not earned. Refused first, challenged second.
         */
        if (allowed && declared.stepUp && request.credentialKind !== 'session') {
            refuseCredentialStepUp(request, response, declared.stepUp, scope);
            return;
        }

        if (allowed && declared.stepUp && !provedRecentlyEnough(request, declared.stepUp)) {
            auditRefusal(request, {
                action: coreAuditActions.SECURITY_REAUTH_REQUIRED,
                actorScope: scope,
                metadata: { reason: 'step_up_required', permission, tier: declared.stepUp }
            });
            challengeForFreshAuth(response, reauthWindowSeconds(declared.stepUp));

            return;
        }

        /**
         * A staff role switched off for want of an authenticator app: say so, so the client can
         * send the person to enrol instead of showing a bare refusal.
         */
        if (
            !allowed &&
            request.authContext &&
            wouldHoldOnceEnrolled(request.authContext, action, subject)
        ) {
            auditRefusal(request, {
                action: coreAuditActions.SECURITY_FORBIDDEN,
                actorScope: scope,
                metadata: { reason: 'second_factor_enrollment_required', permission }
            });
            rejectResponse(response, 403, [
                {
                    code: ERROR_CODES.SECOND_FACTOR_ENROLLMENT_REQUIRED,
                    message: t(errorLocaleKeyFor(ERROR_CODES.SECOND_FACTOR_ENROLLMENT_REQUIRED))
                }
            ]);
            return;
        }

        if (!allowed) {
            auditRefusal(request, {
                action: coreAuditActions.SECURITY_FORBIDDEN,
                actorScope: scope,
                metadata: { reason: 'missing_permission', permission }
            });
            rejectResponse(response, 403, [{ code: deniedCode, message: t(deniedMessageKey) }]);
            return;
        }

        next();
    }

    /**
     * The rule this guard closes over, otherwise invisible once mounted — `tests/support/routes.ts`
     * reads it back so the contract sweep can ask, per route, WHICH roles a 403 is correct for,
     * rather than only whether a guard is present at all.
     */
    return Object.assign(requirePermissionGuard, { permission: { action, subject } });
};

/**
 * The judge's own refusal: the credential was refused, or resolved to nobody. The cookie guard
 * answers 401 for this class alone, so any other throw from the judge is a fault (500), never a
 * quiet 401. Not exported: only this file throws and catches it.
 */
class SessionCookieRefusedError extends Error {}

/**
 * Turns what a session cookie resolved to into the signed-in user. A refused credential is
 * recorded as a miss (`noteMiss`) before it throws.
 *
 * Throws when the credential is refused (forged, expired, revoked), and leaves that distinct from
 * "resolved to nobody" on purpose: the callers below disagree about what a refusal should mean
 * (401 to a connecting client; fail-closed to an already-open stream that cannot be told apart
 * from a revoked one), so only they may decide.
 *
 * @param request - only for the audit trail of a miss; never re-authenticated from it
 * @param resolution - what the session cookie resolved to
 * @returns the resolved user, or `undefined` when the cookie resolved to nobody
 * @throws {SessionCookieRefusedError} when the credential itself was refused
 */
const sessionUserOf = (request: Request, resolution: Resolution<AuthContext | undefined>) => {
    if ('miss' in resolution) {
        noteMiss(request, 'session', resolution);
        throw new SessionCookieRefusedError(`Session cookie refused: ${resolution.miss}`);
    }
    return resolution.ok;
};

/**
 * Judges a resolved cookie against a rule, auditing a refusal exactly as {@link requirePermissionViaCookie}
 * answers one — shared by that connect-time guard and by {@link stillHoldsRuleViaCookie}'s periodic
 * recheck of an already-open stream, so the two can never disagree about who holds the rule.
 *
 * @param request - only for the audit trail; never re-authenticated from it
 * @param resolution - what the session cookie resolved to
 * @param action - the action to check
 * @param subject - the subject it is asked about
 * @returns the resolved user when they hold the rule, otherwise `undefined`
 * @throws {SessionCookieRefusedError} when the credential itself was refused, or resolved to nobody
 */
const judgeRuleHolder = <TSubject extends PermissionSubject>(
    request: Request,
    resolution: Resolution<AuthContext | undefined>,
    action: ActionOn<TSubject>,
    subject: TSubject
) => {
    const user = sessionUserOf(request, resolution);
    // A cookie that resolves to nobody has no rule to lack: 401 like every other guard, never 403.
    if (user === undefined)
        throw new SessionCookieRefusedError('Session cookie resolved to nobody');
    const allowed = holds(callerForSubject(user, subject), action, subject);

    if (!allowed) {
        auditRefusal(request, {
            action: coreAuditActions.SECURITY_FORBIDDEN,
            actorUserId: user.id,
            metadata: { reason: 'missing_permission', permission: ruleId(action, subject) }
        });
    }

    return allowed ? user : undefined;
};

/**
 * The cookie guard both {@link requirePermissionViaCookie} and {@link requireSessionViaCookie}
 * are: read the session cookie, resolve it, let `judge` admit or refuse the user, and leave the
 * caller and the stream's recheck on the request.
 *
 * @param name - the middleware's function name; the route-table tests read it back to tell the two guards apart
 * @param judge - returns the admitted user, or `undefined` to answer 403; throws
 * `SessionCookieRefusedError` to answer 401. Any other throw is a fault and goes to the error
 * handler (500), as does a resolver failure (an outage, 503), which never reaches it.
 * @returns an Express middleware
 */
const cookieGuard = (
    name: string,
    judge: (
        request: Request,
        resolution: Resolution<AuthContext | undefined>
    ) => AuthContext | undefined
) =>
    /**
     * Sets the function's `name` (a plain property is read-only):
     * https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/defineProperty
     */
    Object.defineProperty(
        function cookieSessionGuard(request: Request, response: Response, next: NextFunction) {
            const sessionToken = readSessionCookie(request);

            // No cookie is 401 (who are you); a valid cookie without the key is 403 (not you).
            if (!sessionToken) {
                refuseUnauthenticated(request, response, cookieUnauthorizedErrors());
                return;
            }

            /**
             * `.then(onWatch, next)`: a resolver that REJECTS is an outage (the database), which the
             * central handler answers 503; a bad cookie never rejects, it resolves to a miss.
             * The trailing `.catch` is the judge's deliberate refusal (no user, so 401); any other throw
             * goes to the error handler (500).
             */
            watchCookie(sessionToken)
                .then((watch) => {
                    const user = judge(request, 'miss' in watch ? watch : { ok: watch.ok.context });
                    // `'miss' in watch` only narrows the type: the judge already threw for a miss.
                    if (!user || 'miss' in watch) {
                        rejectResponse(response, 403, [t('generic.error-forbidden')]);
                        return;
                    }

                    request.authContext = user;
                    // Staff notices filter by the caller's CURRENT sets, so the tenant caller is always set.
                    request.caller = callerInScope(user, 'tenant');
                    request.sessionRecheck = watch.ok.recheck;
                    next();
                }, next)
                .catch((error: unknown) => {
                    // Only the judge's own refusal is a 401; any other throw is a fault.
                    if (error instanceof SessionCookieRefusedError) {
                        refuseUnauthenticated(request, response, cookieUnauthorizedErrors());
                        return;
                    }
                    next(error);
                });
        },
        'name',
        { value: name }
    );

/**
 * {@link requirePermission} for endpoints a BROWSER opens without being able to set a header —
 * SSE, via `EventSource`, which cannot send `Authorization`. The session cookie is the credential,
 * verified as the deployment verifies a session anywhere else: a revoked one is rejected rather
 * than merely an expired one.
 *
 * Leaves the stream's recheck on `request.sessionRecheck`, bound to the session FAMILY rather than
 * to this cookie's value, which the next rotation supersedes.
 *
 * @see docs/understand/security.md#why-the-sse-endpoints-authenticate-by-cookie
 * @param action - the action this route requires
 * @param subject - the subject it is taken on
 * @throws Error at mount time when no module declares the rule
 */
export const requirePermissionViaCookie = <TSubject extends PermissionSubject>(
    action: ActionOn<TSubject>,
    subject: TSubject
) => {
    assertDeclared(action, subject);

    return cookieGuard('requirePermissionViaCookieGuard', (request, resolution) =>
        judgeRuleHolder(request, resolution, action, subject)
    );
};

/**
 * {@link isAuth} for a stream a BROWSER opens without being able to set a header: signed in is
 * enough, no rule is asked. For a caller's own data (the notification bell) that no signed-in
 * account can lack. Sets the same request state as {@link requirePermissionViaCookie}.
 *
 * A cookie that resolves to nobody answers 401, not 403: there is no rule to lack.
 *
 * @returns an Express middleware
 */
export const requireSessionViaCookie = () =>
    cookieGuard('requireSessionViaCookieGuard', (request, resolution) => {
        const user = sessionUserOf(request, resolution);
        if (!user) {
            throw new SessionCookieRefusedError('Session cookie resolved to nobody');
        }
        return user;
    });

/**
 * What a stream's recheck answers when its check throws: `false`, so the stream ends. The judge's
 * own refusal is the expected way a session ends and says nothing; anything else (a resolver
 * outage, a bug) ends the stream too but is logged, so it is not mistaken for a revocation.
 *
 * @param error - what the recheck threw
 * @returns `false`, always
 */
const endsStreamOnFailure = (error: unknown): false => {
    if (!(error instanceof SessionCookieRefusedError)) {
        logger.warn('Session recheck failed', { error });
    }
    return false;
};

/**
 * {@link requirePermissionViaCookie}'s check, re-run outside the request lifecycle — for the
 * streams that connect via that guard and then stay open. Revocation lands on the next request
 * everywhere else in this codebase; a stream has no next request until something closes it, so
 * the stream calls this every 30 seconds and ends on `false`.
 *
 * Fails closed: a resolver error (a revoked family, a datastore outage) answers `false`, the same
 * as a role that no longer holds the rule — indistinguishable from outside, and both mean the stream
 * stops. A request the guard never admitted has nothing to recheck, which is the same answer.
 *
 * @param request - the request that opened the stream, carrying the guard's recheck
 * @param action - the action to re-check
 * @param subject - the subject it is asked about
 * @returns whether the caller still holds the rule
 */
export const stillHoldsRuleViaCookie = <TSubject extends PermissionSubject>(
    request: Request,
    action: ActionOn<TSubject>,
    subject: TSubject
): Promise<boolean> =>
    Promise.resolve()
        .then(() => request.sessionRecheck?.() ?? { miss: 'revoked' as const })
        .then((resolution) => judgeRuleHolder(request, resolution, action, subject) !== undefined)
        .catch(endsStreamOnFailure);

/**
 * {@link stillHoldsRuleViaCookie} for a stream behind {@link requireSessionViaCookie}: still true
 * while the session family is live and resolves to a user. Ends the stream on revocation or ban.
 *
 * @param request - the request that opened the stream, carrying the guard's recheck
 * @returns whether the session is still signed in
 */
export const stillSignedInViaCookie = (request: Request): Promise<boolean> =>
    Promise.resolve()
        .then(() => request.sessionRecheck?.() ?? { miss: 'revoked' as const })
        .then((resolution) => sessionUserOf(request, resolution) !== undefined)
        .catch(endsStreamOnFailure);

/** What {@link requireFreshAuth} may additionally demand, beyond how recently. */
export interface FreshAuthOptions {
    /**
     * Every one of these RFC 8176 values must appear in `authContext.amr` — fresh AND
     * second-factored. `requireFreshAuth('critical', { methods: ['otp'] })` is the payoff for
     * carrying `amr` as an array instead of a boolean: a future WebAuthn passkey is `amr: ['hwk']`
     * and a new caller of this option, no guard or route changes.
     */
    methods?: readonly string[];
}

/**
 * Reject with a step-up challenge unless the caller proved themselves within the tier's window,
 * and (when `options.methods` is given) unless every one of those methods is in their `amr`.
 * MUST run after `isAuth`.
 *
 * **401, not 403** — this repository's own rule as well as RFC 9470's (see the `@see` below):
 * the status names the client's next move, and 401 means "authenticate and try again", which is
 * the literal definition of step-up. The rejection carries both dialects: `WWW-Authenticate` for
 * anything that speaks OAuth, this app's own `errors[].code` envelope for its own clients, which
 * read `errors[].code` and never the header.
 *
 * @see docs/understand/security.md#_401-or-403-and-why-the-guards-agree
 * @param tier - how recently `authContext.authTime` must have been set; the seconds are read
 *   per request from `NODE_REAUTH_TIME_<TIER>`, never frozen when the router loads
 * @param options - additional requirements beyond recency — see {@link FreshAuthOptions}
 */
export const requireFreshAuth =
    (tier: StepUpTier, options: FreshAuthOptions = {}) =>
    (request: Request, response: Response, next: NextFunction) => {
        const maxAgeSeconds = reauthWindowSeconds(tier);
        const { authContext } = request;

        /**
         * No session to age. A key or a token can never step up, so it is refused as forbidden
         * (see {@link refuseCredentialStepUp}); a request with no kind is no session either. With
         * no caller at all a route mounted this guard without `isAuth` first, so it answers like
         * any other unauthenticated request.
         */
        if (request.credentialKind !== 'session' || !authContext) {
            if (request.caller || authContext) {
                refuseCredentialStepUp(request, response, tier);
                return;
            }
            refuseUnauthenticated(request, response, cookieUnauthorizedErrors());
            return;
        }

        const ageSeconds = Math.floor(Date.now() / 1000) - authContext.authTime;
        const hasRequiredMethods = (options.methods ?? []).every((method) =>
            authContext.amr.includes(method)
        );
        if (ageSeconds <= maxAgeSeconds && hasRequiredMethods) {
            next();
            return;
        }

        /**
         * Audited like every other refusal of the identity guards, so a route mounting
         * `requireFreshAuth`/`requireFreshAuthWhen` directly leaves the same trail as
         * `requirePermission`'s own step-up path (`declared.stepUp`).
         */
        auditRefusal(request, {
            action: coreAuditActions.SECURITY_REAUTH_REQUIRED,
            metadata: { reason: 'fresh_auth_required', tier, maxAgeSeconds }
        });
        challengeForFreshAuth(response, maxAgeSeconds, options.methods);
    };

/**
 * `requireFreshAuth`, but only when `predicate` says this particular request needs it — for a
 * route where freshness depends on WHAT changed, not just who's asking. `PUT /account` is why
 * this exists: it only needs a fresh session when the email is changing, and an unconditional
 * gate would prompt for a password on every avatar upload — a prompt people learn to dismiss is a
 * prompt that protects nothing.
 *
 * **Mount order matters when `predicate` reads `request.body`.** `PUT /account` accepts
 * `multipart/form-data`, so `request.body` does not exist until `upload.image()` has run — a
 * predicate guard mounted before it reads an empty object and gates nothing. Mount this AFTER
 * whatever populates the body the predicate reads.
 *
 * @param predicate - reads the request and decides whether THIS one needs a fresh session; it may
 *   answer later, and a rejection reaches the error handler
 * @param tier - passed through to {@link requireFreshAuth} when the predicate is true
 * @param options - passed through too: what the fresh session must additionally have proved
 */
export const requireFreshAuthWhen =
    (
        predicate: (request: Request) => boolean | Promise<boolean>,
        tier: StepUpTier,
        options: FreshAuthOptions = {}
    ) =>
    (request: Request, response: Response, next: NextFunction) => {
        const dispatch = (needsFreshAuth: boolean): void => {
            if (needsFreshAuth) requireFreshAuth(tier, options)(request, response, next);
            else next();
        };

        // A predicate may need a read ("is this role actually changing?"), so it may answer later.
        const answer = predicate(request);
        if (typeof answer === 'boolean') dispatch(answer);
        else answer.then(dispatch).catch(next);
    };
