/**
 * @module
 * Auth context types: who is making this request ({@link AuthContext}), what an authorization
 * rule may safely read about them ({@link Caller}), and what a service reads about the request
 * that carried them ({@link CallerContext}). Decouples HTTP/auth flow from Mongoose document
 * internals — controllers, middleware and the `@kernel` resolver port depend on these, never on
 * `UserDocument`. `callerContextOf`/`tenantCallerContextOf`, which build a `CallerContext` from a
 * live request, stay in `http/request.ts` — that is HTTP work, not a type.
 */

/**
 * The two worlds a caller can act in, and which of them one acts in — generated from the `scopes:`
 * of `shared/authorization-keys.generated.yaml`, so the YAML is the only place they are spelled.
 */
export { AUTHORIZATION_SCOPES, type AuthorizationScope } from '@api/permission-vocabulary';

/**
 * The resolved caller — both the kernel resolver's own answer and the transport-safe shape
 * threaded through the request. One interface, not two, so the resolver's answer and the DTO
 * cannot drift out of field-for-field sync.
 */
export interface AuthContext {
    id: string;
    email: string;
    username: string;
    /**
     * The role names this person holds, one per scope.
     *
     * A person may run a site AND operate the installation — those are different jobs with
     * different keys, and one field could not say which. What stays true is that a REQUEST acts
     * in exactly one scope: `callerForSubject` (`kernel/permissions.ts`) picks the one the key
     * being checked belongs to, so a tenant-scope rule is never
     * answered from the platform role and a platform-scope rule is never answered from the tenant one.
     *
     * A name is data a deployment may rename; a key is code. Nothing decides anything from these
     * directly — `callerForSubject` (`kernel/permissions.ts`) turns them into keys first.
     */
    roles: {
        /**
         * The role held inside the site, or `null` when no membership row exists — every real
         * signup path writes one immediately, so this is a rare, defensive case rather than the
         * common one. `permissions.ts`'s `keysInScope` treats it as "no role", never as a guess:
         * the anonymous baseline, same as a stranger gets, never less. A stranger never reaches
         * this type at all — they are `guest` via `anonymousCaller()`, a `Caller` built directly.
         */
        tenant: string | null;
        /** The role held over the installation, or `null` for the overwhelming majority. */
        platform: string | null;
    };
    /**
     * The site this person belongs to — the one site every account belongs to, `DEPLOYMENT_TENANT_ID`.
     *
     * Read from the account and never from a request parameter, which is what makes a
     * cross-tenant read impossible to express by accident rather than merely discouraged.
     */
    tenantId: string;
    imageUrl?: string;
    /**
     * Epoch seconds this session last actually proved itself — carried from the token's own
     * required `auth_time` claim, never derived here. See `TokenData` in a session token module.
     * `requireFreshAuth` is what reads this; nothing else should need to.
     */
    authTime: number;
    /** How `authTime` was proved — RFC 8176 values, `['pwd']` today. Same source as `authTime`. */
    amr: readonly string[];
    /**
     * Whether the account has a second factor armed, read fresh off the document on every request
     * (the resolver already loads it). The identity routes demand an `otp` proof only of a caller
     * for whom this is true; a non-2FA account is asked nothing new.
     */
    twoFactorArmed: boolean;
    /**
     * Whether an authenticator app (TOTP) is armed, read fresh like `twoFactorArmed`. A staff role
     * grants nothing while this is `false`: a mailed code is not a second factor for a role that
     * reads customer data (`callerInScope` in `kernel/permissions.ts`).
     */
    authenticatorArmed: boolean;
    /**
     * Whether the account's address is proven (`User.verifiedAt` is set), read fresh on every
     * request. It is what makes the account a `customer` rather than `unverified` — the audience
     * role is computed from this, never stored (`audienceOf` in `kernel/permissions.ts`).
     */
    verified: boolean;
    /**
     * The account's analytics consent choice, read fresh from the document on every request.
     * Absent until the account has answered once: only then may the visitor's banner header speak
     * for it. Carried through to `CallerContext` for `emitAnalyticsEvent`'s own gate.
     */
    analyticsConsent?: boolean;
    /**
     * The session stamps this request was judged by; absent when no session carries it (a sign-in
     * answer, an api key). The idle and lifetime countdowns a session answer reports read this, so
     * the client's clock and the server's never disagree.
     */
    sessionClock?: SessionClock;
    /**
     * The rules a personal token holds, present only on the context of a request that arrived with
     * one. `callerInScope` caps the owner's rules to these, so a token never holds more than its
     * owner holds at that moment. Absent on a session: its holder is the whole person.
     */
    tokenRules?: readonly string[];
    /**
     * The account's session epoch this session was proved under, ms; absent when no account
     * session carries the request (a key, a token, a guest). A write that rests on the session
     * applies only while the account's own epoch still equals this one.
     */
    sessionEpoch?: number;
}

/**
 * Which credential family carried a request, and the `kind` label of a refused credential's
 * metric and audit line. `getAuth` is the only writer of `request.credentialKind`.
 *
 * - `session`:        a person signed in (bearer or cookie)
 * - `api_key`:        an `sk_…` integration key, acting as itself
 * - `personal_token`: a `pat_…` token, acting as its owner under the owner's current rights
 */
export type CredentialKind = 'session' | 'api_key' | 'personal_token';

/**
 * The two stamps a session's countdowns run from, as the request that read them saw them.
 */
export interface SessionClock {
    /**
     * When the session last counted as active: now when this request writes the stamp, else the
     * saved one (which lags real activity by up to one stamp interval).
     */
    lastActiveAt: Date;
    /** When the session family signed in; a refresh keeps it. The staff lifetime cap runs from here. */
    startedAt: Date;
}

/**
 * The auth context as an *authorization decision* sees it.
 *
 * `AuthContext` describes what a resolved caller IS; `Caller` describes what a rule about a
 * caller may safely ASK. The difference is real: `email`, `username`, `roles` and `imageUrl` are
 * identity, not permission, and an authorization rule that reads them is one nobody can audit by
 * its type.
 *
 * `scope` and `permissions` are REQUIRED, and that is the fail-closed half: a caller cannot be
 * assembled half-formed and then silently evaluated against a scope nobody chose. An anonymous
 * request is not a gap to handle but a value to build — `anonymousCaller()` — so "stranger" has
 * one spelling instead of four. `callerForSubject` (`kernel/permissions.ts`) is what turns an
 * `AuthContext`'s two role names into
 * exactly one of these, per key.
 *
 * Identity stays optional because a stranger genuinely has none; a rule that needs an id and is
 * handed `undefined` drops its own rule rather than widening — see `resolveConditions`.
 *
 * Discriminated on `scope`: a `'tenant'` caller's `tenantId` is a proven `string`, a `'platform'`
 * caller's is proven `null` — narrowing on `scope` is what lets a module read its site's id with
 * no runtime check and no `!`.
 */
export type Caller = TenantCaller | PlatformCaller;

/**
 * A caller acting inside a site. The arm is named so a function that only makes sense in tenant
 * scope can DEMAND it — see `TenantCallerContext` — instead of accepting the whole union and
 * narrowing it back at runtime.
 */
export interface TenantCaller {
    scope: 'tenant';
    /** The site this request acts in — every tenant-scope caller has one, the compiler proves it. */
    tenantId: string;
    /** Who they are, when they are anyone. `null`/absent for a stranger. */
    id?: string | null;
    /** The permission keys the caller's role in that scope holds. */
    permissions: readonly string[];
    /**
     * Holds every key this scope declares — `kernel/permissions.ts`'s `holdsEveryDeclaredRule`,
     * computed once where the caller is built rather than re-derived (and re-imported past the
     * kernel boundary) at every call site that needs "is this an admin" for something other than a
     * permission check, e.g. the audit trail's `actorRole`.
     */
    unrestricted: boolean;
    /**
     * Is this `SYSTEM_ACTOR` — the application acting on nobody's behalf — rather than a real
     * account, computed once alongside {@link unrestricted} and for the identical reason: the
     * audit trail's `actorRole` needs to tell "a background job did this" from "an admin did
     * this" without importing `kernel/permissions`' `SYSTEM_ACTOR` past the infrastructure
     * boundary (`infrastructure` may not reach `kernel` — see `eslint.config.ts`).
     */
    system: boolean;
}

/** A caller acting over the installation itself, which has no site to be scoped to. */
export interface PlatformCaller {
    scope: 'platform';
    /** Platform scope is tenant-less by definition. */
    tenantId: null;
    /** Who they are, when they are anyone. `null`/absent for a stranger. */
    id?: string | null;
    /** The permission keys the caller's role in that scope holds. */
    permissions: readonly string[];
    /** Same as {@link TenantCaller.unrestricted}, for the platform scope. */
    unrestricted: boolean;
    /** Same as {@link TenantCaller.system} — `SYSTEM_ACTOR` never actually resolves to this arm (it holds no platform role), but the field stays on both so a `Caller` read never has to narrow first. */
    system: boolean;
}

/**
 * Everything a service needs to know about the request that reached it — who made it, where it
 * came from, what language it was made in — built once in the controller and passed down, because
 * the service tier is defined by never seeing a `Request`. Threaded rather than read off an
 * `AsyncLocalStorage` so a missing `CallerContext` is a compile error, not an ALS accessor
 * silently returning the wrong (or no) request across an async boundary.
 *
 * @see docs/understand/analytics.md#caller-context
 */
export interface CallerContext {
    /**
     * The caller as an authorization decision sees them, in TENANT scope.
     *
     * Tenant scope because that is what an audit row and an analytics event are about: something
     * that happened inside a site. Platform work resolves its own caller per key, in the guard,
     * and never travels on this.
     */
    caller: Caller;
    /**
     * The tenant role name behind {@link caller} — `AuthContext.roles.tenant`, absent when the
     * request never resolved one at all (see `STRANGER` in `http/request.ts`).
     *
     * `caller.permissions` is the expanded key list a rule reads; this is the NAME a person would
     * recognise, kept only for the audit trail's `actorRoleName` — a renamed role invalidates a
     * value read from here, never a decision made from `caller`, which is why the two travel
     * separately instead of one standing in for the other.
     */
    actorRoleName?: string;
    /**
     * The api-key or personal token behind {@link caller} — `request.credentialId` — absent for
     * every request that resolved a human session instead. Sibling to {@link actorRoleName} rather than a replacement
     * for it. The audit trail's `actorCredentialId` reads it ("acted via key `sk_a1b2c3d4`"), and a
     * rule that asks "is this the caller's own record" reads it too: a key is never its minter.
     * On a refusal the refusing guard may set it to the key that was presented (only when its
     * secret was right); that context never reaches a rule.
     */
    actorCredentialId?: string;
    /** The caller's address, as Express resolved it (trust-proxy aware). */
    ip?: string;
    /** The `User-Agent` the caller sent, if any. */
    userAgent?: string;
    /** The `Host` header the caller sent, if any. */
    host?: string;
    /** The request id assigned by the request-id middleware, for correlating with the access log. */
    requestId?: string;
    /** The caller's own `x-request-id`, when it sent a well-formed one — recorded, never trusted. */
    clientRequestId?: string;
    /**
     * The language this request was made in, negotiated from `Accept-Language` — the FALLBACK for
     * copy addressed to someone whose own preference is unknown.
     *
     * On this interface, not a second parameter, because without it a service composing email
     * needed `request.locale` reached from the controller, pulling compose-and-enqueue logic up
     * out of services. Optional, and last in precedence: a stored preference is the better answer
     * wherever one exists.
     */
    locale?: string;
    /**
     * The caller's analytics consent choice — the stored `AuthContext.analyticsConsent`, else the
     * `Analytics-Consent` header the frontend forwards from the visitor's own banner choice.
     * Three answers: `true`, `false` (an explicit no) and `undefined` (never asked). The key stays
     * required, so a context built without thinking about it is a compile error.
     */
    analyticsConsent: boolean | undefined;
    /**
     * The account's session epoch the request's session was proved under, ms —
     * `AuthContext.sessionEpoch`, absent when no account session carries the request.
     */
    sessionEpoch?: number;
}

/**
 * A {@link CallerContext} whose caller is proven to be acting inside a site.
 *
 * Exists so a tenant-only module's services can take `context.caller.tenantId` as a `string` and
 * state that requirement in their signature, instead of each one narrowing the union back at
 * runtime. `api-keys` and `webhooks` are entirely tenant-scoped — every key either declares
 * `scope: tenant` in `shared/authorization-keys.generated.yaml` — so both would otherwise need their own
 * identical `tenantOf()` helper to do exactly that.
 */
export interface TenantCallerContext extends CallerContext {
    caller: TenantCaller;
}

/**
 * Why a presented credential was refused. `invalid_signature` and `malformed` are an attack on a
 * credential; `revoked`, `expired` and `idle` are normally a person holding a stale one (`idle`: a
 * staff session that saw no real request for too long). `suspended` is only ever an API key's or a
 * personal token's: its owner is banned, removed or waiting for deletion. It is neither an attack
 * nor final, since the credential works again when the account does.
 */
export type ResolveMissReason =
    'invalid_signature' | 'malformed' | 'revoked' | 'expired' | 'idle' | 'suspended';

/** What a request tells the resolver beyond its credential. */
export interface ResolveOptions {
    /**
     * The request is not the person acting — a poll, a keep-alive — so it must not count as
     * activity for the idle timeout.
     */
    passive?: boolean;
}

/**
 * What a resolver answers: the resolved value, or the reason the credential was refused.
 *
 * A miss may carry `credentialId`: the public name of an API key or personal token whose SECRET
 * matched, for the audit trail only. No session resolver sets it.
 */
export type Resolution<T> = { ok: T } | { miss: ResolveMissReason; credentialId?: string };
