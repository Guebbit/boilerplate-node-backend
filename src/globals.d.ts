/**
 * @module
 * Ambient augmentations to Express's `Request`/`Response` types, so every handler in the app sees
 * the fields middleware actually attaches (auth context, request id, locale, uploaded urls)
 * without an explicit import at each call site.
 */

import type { TFunction } from 'i18next';
import type { AuthContext, Caller, CredentialKind, Resolution } from './types/auth-context';

declare module 'express-serve-static-core' {
    interface Request {
        /** Transport-safe auth context DTO (available after auth middleware). */
        authContext?: AuthContext;
        /**
         * The same caller as an authorization decision sees them, in TENANT scope — resolved once
         * by the auth guard so nothing below has to turn two role names into keys again.
         *
         * Set with {@link authContext} for a session or a personal token, alone for an API key; absent
         * for an anonymous request. Platform-scope
         * questions are resolved per key inside the guard and never travel on the request: a
         * request acts in one scope, and which one is settled by what is being asked.
         */
        caller?: Caller;
        /**
         * The resolved credential's public id (`sk_` or `pat_` plus eight characters), set only on
         * the CREDENTIAL path (`getAuth`'s `sk_…` and `pat_…` branches) and absent for a session.
         * Carried onto `CallerContext.actorCredentialId` for the audit trail, and read by
         * `apiKeyLimiter` (`@infrastructure/http/middlewares/rate-limit`) to key its budget on the
         * credential rather than the caller's address.
         */
        credentialId?: string;
        /**
         * Which credential family `getAuth` resolved this request from. Set by `getAuth` alone;
         * every guard that asks "a person, or a machine?" reads it, and a request that carries a
         * caller with no kind (the cookie guard of an SSE stream sets none, on purpose) is refused
         * by the identity guards, by a platform rule and by step-up.
         */
        credentialKind?: CredentialKind;
        /**
         * Which credential carried the human session `getAuth` resolved: the `Authorization` header
         * or, in a deployment whose sessions live in a cookie, the cookie. Absent on an anonymous
         * request, a credential request, and one `requirePermissionViaCookie` resolved for an SSE
         * stream.
         */
        sessionVia?: 'bearer' | 'cookie';
        /** Set by `getAuth` when the credential it refused was a staff session that idled out. */
        sessionIdle?: boolean;
        /**
         * Set once a refused credential has been logged (a miss, or a session that names nobody), so
         * the 401 that follows does not log the same request a second time.
         */
        refusalLogged?: boolean;
        /**
         * Set by `requirePermissionViaCookie` for an SSE stream: re-answers who the session is, for
         * as long as its family lives, whatever happens to the cookie that opened it.
         */
        sessionRecheck?: () => Promise<Resolution<AuthContext | undefined>>;
        requestId?: string;
        /** The caller's own well-formed `x-request-id`, kept for correlation; never the request id. */
        clientRequestId?: string;
        /**
         * URLs of the images this request uploaded, set only when there was no broker to hand the
         * digest job to (`quarantineUploadedImages` ran the pipeline inline). Read through
         * `readUploadedImage`, never directly: the point of the value is that a controller cannot
         * tell a local path from a CDN url.
         */
        storedImageUrls?: string[];
        /** Thumbnail urls produced alongside {@link storedImageUrls} in the same inline run. */
        storedThumbnailUrls?: string[];
        /**
         * Quarantine keys of the images this request uploaded, set only when a broker is
         * configured — the digest happens later, in the worker, keyed by these
         * (`imageStore.quarantine()`'s return value). Read through `readUploadedImage`.
         */
        quarantinedImageKeys?: string[];
        /**
         * Set once a write has taken ownership of this request's upload (`claimUpload`). An upload
         * still unclaimed when the response closes with a 4xx or 5xx is deleted by the upload
         * middleware's close hook, so a refused request leaves no orphan behind.
         */
        uploadClaimed?: boolean;
        /**
         * The body exactly as it arrived, kept for the routes whose callers SIGN it — a signature
         * covers bytes, and `JSON.stringify(request.body)` is not those bytes. Set by the JSON
         * parser's `verify` hook in `app/security.ts`, and only for the paths listed there.
         */
        rawBody?: Buffer;
        /** Locale negotiated from `Accept-Language` (set by the locale middleware). */
        locale?: string;
        /**
         * `t` bound to `request.locale`. The explicit form of the ambient `t` exported by
         * `@infrastructure/i18n`, which resolves to this same binding for anything on the request's
         * async chain.
         */
        t?: TFunction;
    }
}
