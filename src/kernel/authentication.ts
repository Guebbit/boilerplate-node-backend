/**
 * @module
 * Who is making this request — a port the kernel declares and a sign-in module supplies at boot. Three
 * outcomes, and callers depend on the difference:
 *
 * Miss:        resolves `{ miss: reason }` — token malformed, expired, wrongly signed or revoked.
 * Nobody:      resolves `{ ok: undefined }` — token verified, user no longer exists.
 * Failure:     rejects — Mongo/Redis unreachable, or anything nobody anticipated. Never a "your
 *               credentials are wrong": the guard hands it to the global error handler.
 *
 * A session bearer gets 401 for both of the first two, except on a `security: []` operation, so a
 * bad token and a deleted account look alike. An `sk_`/`pat_` miss is 401 everywhere. Where
 * sessions live in a cookie, a dead one is cleared and the request goes on as a guest; a stream
 * answers 401. The guard records a miss by its REASON, and logs a nobody without counting it.
 *
 * @see docs/understand/security.md#_401-or-403-and-why-the-guards-agree
 */

import type { Request, Response } from 'express';
import type { AuthContext, Caller, CredentialKind, Resolution, ResolveOptions } from '@types';

export type { Resolution, ResolveMissReason } from '@types';

/** What an SSE stream holds on to between its connect and its periodic recheck. */
export interface StreamWatch {
    /** The caller the cookie names right now, as {@link AuthResolver.fromCookie} would answer. */
    context: AuthContext | undefined;
    /**
     * Re-answers "who is this, still?" for as long as the session's FAMILY lives, however many
     * times its credential is rotated or replaced in the meantime. A stream outlives one credential.
     */
    recheck: () => Promise<Resolution<AuthContext | undefined>>;
}

/**
 * Turns a session credential into the user it names. Implemented by a sign-in module, which knows what
 * the credential is (a signed access token, or an opaque `ses_…` id) — the kernel only knows where
 * on the request it travels.
 */
export interface AuthResolver {
    /** The value of `Authorization: Bearer …`, when it is not an `sk_…` key or a `pat_…` token. */
    fromBearer: (
        token: string,
        options?: ResolveOptions
    ) => Promise<Resolution<AuthContext | undefined>>;
    /** The value of the session cookie. */
    fromCookie: (
        token: string,
        options?: ResolveOptions
    ) => Promise<Resolution<AuthContext | undefined>>;
    /** The session cookie of an SSE stream: who it names now, and a recheck that survives rotation. */
    watchCookie: (token: string) => Promise<Resolution<StreamWatch>>;
    /**
     * Whether the session cookie authenticates EVERY route, or only an SSE stream, which cannot
     * send a header. Answered per call: it follows the deployment's session mode.
     */
    cookieAuthenticates: () => boolean;
    /**
     * Clear a session cookie that can never work again (refused, or naming an account that may no
     * longer act), so the browser stops sending it. Which cookies go, and the flags a clear must
     * match, live with the module that set it.
     */
    clearDeadCookie: (response: Response) => void;
}

/** The currently registered resolver, or `undefined` before a sign-in module boots and installs one. */
let resolver: AuthResolver | undefined;

/**
 * The prefix every opaque session id carries — `ses_<random>`. Like {@link API_KEY_TOKEN_PREFIX} it
 * is a plain string the dispatch can test, and it can collide with neither a JWT (`eyJ…`) nor a
 * machine credential.
 */
export const SESSION_TOKEN_PREFIX = 'ses_';

/**
 * The prefix every integration key carries — `sk_<prefix>_<secret>`. A JWT is base64url of
 * `{"alg"`, so it always begins `eyJ`; the two can never collide, which is what lets `getAuth`
 * dispatch on this string alone instead of attempting a JWT parse first. Lives here, not in
 * a credential module, because the DISPATCH between the credential paths is a kernel concern — the same
 * reason the `AuthResolver` port itself lives here rather than in a sign-in module.
 */
export const API_KEY_TOKEN_PREFIX = 'sk_';

/**
 * The prefix every personal token carries — `pat_<prefix>_<secret>`. A fork that brands its tokens
 * changes this one constant.
 */
export const PERSONAL_TOKEN_PREFIX = 'pat_';

/** The credential kinds a bearer prefix names: everything but a session. */
export const BEARER_CREDENTIAL_KINDS = [
    'api_key',
    'personal_token'
] as const satisfies readonly Exclude<CredentialKind, 'session'>[];

/** One of the kinds {@link BEARER_CREDENTIAL_KINDS} lists: the credentials a bearer prefix names. */
export type BearerCredentialKind = (typeof BEARER_CREDENTIAL_KINDS)[number];

/** One prefix per kind: the record is exhaustive, so a new kind cannot be added without one. */
const BEARER_PREFIXES: Record<BearerCredentialKind, string> = {
    api_key: API_KEY_TOKEN_PREFIX,
    personal_token: PERSONAL_TOKEN_PREFIX
};

/**
 * Which credential kind a bearer token's prefix names, or `undefined` for a session credential.
 *
 * @param token - the value of `Authorization: Bearer …`
 */
export const bearerCredentialKindOf = (token: string): BearerCredentialKind | undefined =>
    BEARER_CREDENTIAL_KINDS.find((kind) => token.startsWith(BEARER_PREFIXES[kind]));

/**
 * Whether `getAuth` resolved a human SESSION — by bearer header, or by cookie in a deployment whose
 * sessions live in one.
 *
 * `credentialKind` is what says so, and `authContext` alone does not: `requirePermissionViaCookie`
 * writes `authContext` from the session cookie for an SSE stream, where a browser cannot send a
 * header, and a personal token carries its owner's `authContext` too. In `jwt` mode that cookie
 * must not become a second way to hold a session on every route that checks for one, including ones
 * never built to accept it — so the kind is set only by `getAuth`, and only for a credential the
 * deployment accepts on ordinary routes. A request with no kind is never a session. `getAuth`
 * (`kernel/middlewares/authorizations.ts`) is what sets the kind.
 *
 * @param request - read, never mutated
 * @returns whether this request carries a session `getAuth` accepted
 */
export const hasSession = (request: Request): boolean => request.credentialKind === 'session';

/** What an integration key resolves to: a `Caller` already floored to the key's own permissions. */
export interface ResolvedApiKey {
    kind: 'api_key';
    caller: Caller;
    credentialId: string;
}

/**
 * What a personal token resolves to: the person it acts for and the rules it was made with. The
 * kernel builds the request's context from these (never a fresh login, rules capped at the owner's
 * current ones), so a resolver cannot hand out more than the token holds.
 */
export interface ResolvedPersonalToken {
    kind: 'personal_token';
    owner: AuthContext;
    permissions: readonly string[];
    credentialId: string;
}

/** What a credential resolves to, and the credential's id for the audit trail. */
export type ResolvedCredential = ResolvedApiKey | ResolvedPersonalToken;

/** Turns an opaque bearer credential into what it names. Implemented by a credential module, when present. */
export interface CredentialResolver {
    fromBearerToken: (token: string) => Promise<Resolution<ResolvedCredential>>;
}

/** The currently registered credential resolvers, one per kind; a kind with none is not part of this build. */
const credentialResolvers: Partial<Record<BearerCredentialKind, CredentialResolver>> = {};

/**
 * Install the resolver. Called by the owning module's `onRegistered`.
 * The same object again is a no-op; a different one is two sign-in modules in one build, which
 * would let the later one silently replace the first, so it throws.
 *
 * @param implementation - the module's resolver, one constant object per module
 * @throws {Error} when a different resolver is already installed
 */
export const registerAuthResolver = (implementation: AuthResolver): void => {
    if (resolver !== undefined && resolver !== implementation) {
        throw new Error('two sign-in modules installed');
    }
    resolver = implementation;
};

/**
 * Install the resolver of one credential kind. Called by a credential module's `onRegistered` —
 * mirrors {@link registerAuthResolver}, per kind: two kinds register side by side, a different
 * object for the same kind throws.
 *
 * @param kind - the credential kind this resolver answers
 * @param implementation - the module's resolver, one constant object per module
 * @throws {Error} when a different resolver is already installed for that kind
 */
export const registerCredentialResolver = (
    kind: BearerCredentialKind,
    implementation: CredentialResolver
): void => {
    const installed = credentialResolvers[kind];
    if (installed !== undefined && installed !== implementation) {
        throw new Error('two sign-in modules installed');
    }
    credentialResolvers[kind] = implementation;
};

/** What a session credential resolves to in a build with no sign-in module: a `malformed` miss. */
const NO_SESSION = { miss: 'malformed' as const };

/**
 * Resolve a bearer credential — an access token, or a `ses_…` session id. With no resolver
 * registered (a build with no sign-in module) it is a `malformed` miss, refused like any other bad
 * bearer.
 */
export const resolveBearer = (
    token: string,
    options?: ResolveOptions
): Promise<Resolution<AuthContext | undefined>> =>
    Promise.resolve().then(() => resolver?.fromBearer(token, options) ?? NO_SESSION);

/**
 * Resolve the session cookie of an SSE stream, keeping what its recheck needs. With no resolver
 * registered (a build with no sign-in module) it is a `malformed` miss, like {@link resolveCookie}.
 */
export const watchCookie = (token: string): Promise<Resolution<StreamWatch>> =>
    Promise.resolve().then(() => resolver?.watchCookie(token) ?? NO_SESSION);

/** Resolve the session cookie's value; a `malformed` miss when no resolver is registered. */
export const resolveCookie = (
    token: string,
    options?: ResolveOptions
): Promise<Resolution<AuthContext | undefined>> =>
    Promise.resolve().then(() => resolver?.fromCookie(token, options) ?? NO_SESSION);

/**
 * Clear a session cookie that can never work again (refused, or naming an account that may no
 * longer act), so the browser stops sending it. Which cookies go, and the flags a clear must match,
 * live with the module that set it. A build with no sign-in module has none to clear.
 */
export const clearDeadSessionCookie = (response: Response): void => {
    resolver?.clearDeadCookie(response);
};

/**
 * Whether the session cookie authenticates ordinary routes. `false` when no resolver is
 * registered: a build with no sign-in module has no sessions at all.
 */
export const cookieAuthenticatesRequests = (): boolean => resolver?.cookieAuthenticates() ?? false;

/**
 * Resolve an `sk_…` or `pat_…` credential, for the machine path.
 *
 * With no resolver registered for the kind (a credential module is deletable like any other) it is
 * a `malformed` miss, as in {@link resolveBearer}: nothing in such a build can mint the credential,
 * and the guard answers it 401.
 *
 * @param kind - the kind the token's prefix names ({@link bearerCredentialKindOf})
 * @param token - the whole bearer value
 */
export const resolveCredential = (
    kind: BearerCredentialKind,
    token: string
): Promise<Resolution<ResolvedCredential>> =>
    Promise.resolve().then(
        () => credentialResolvers[kind]?.fromBearerToken(token) ?? { miss: 'malformed' as const }
    );
