---
source: src/globals.d.ts
source_sha256: 730c55a3f6abd187ab17b1ecf32a7f91c0bff135c57616badcb479e011daa132
context_sha256: 5930e651b267ee0d5265d47eff0c614c518302dcedb34a3b70bb5e2f402b4a56
generated_at: 2026-12-29T06:01:20.679474+00:00
model: claude-code:claude-sonnet-5-5
---

# src/globals.d.ts

## Purpose
Ambient type augmentation for Express. It extends `Request` in `express-serve-static-core` with the fields that middleware attaches at runtime: auth context, credential details, request ids, upload results, locale and a bound translator. Handlers can then read these fields without importing anything at each call site.

## Key elements
All members are optional, because each is set only by certain middleware or on certain paths.

- **Auth**
  - `authContext`: the transport-safe `AuthContext` DTO, available after the auth middleware runs.
  - `caller`: the same caller as an authorization decision sees them, in tenant scope. The auth guard resolves it once. It is set together with `authContext` for a session or personal token, alone for an API key, and is absent for anonymous requests. Platform-scope questions are resolved per key inside the guard and never travel on the request.
  - `credentialId`: the public id of the resolved credential (`sk_`/`pat_` plus 8 characters). It is set only on the credential path. It feeds the audit trail (`CallerContext.actorCredentialId`) and `apiKeyLimiter`'s rate-limit key.
  - `credentialKind`: the credential family `getAuth` resolved the request from, as a `CredentialKind`. Guards read it to tell a person from a machine. A caller with no kind is refused by the identity guards, by platform rules and by step-up.
  - `sessionVia`: `'bearer'` or `'cookie'`, the credential that carried the human session.
  - `sessionIdle`: set when the refused credential was a staff session that idled out.
  - `refusalLogged`: set once a refused credential has been logged, so the following 401 doesn't log it again.
  - `sessionRecheck`: an async function returning `Resolution<AuthContext | undefined>`. `requirePermissionViaCookie` sets it for SSE streams, so the stream can re-check who the session is.
- **Request identity**
  - `requestId`
  - `clientRequestId`: the caller's own well-formed `x-request-id`, kept for correlation and never used as the request id.
- **Uploads**
  - `storedImageUrls` and `storedThumbnailUrls`: set when the pipeline ran inline because there was no broker.
  - `quarantinedImageKeys`: set when a broker is configured and the digest happens later in the worker.
  - `uploadClaimed`: set once a write takes ownership of the upload (`claimUpload`).
- **Body**
  - `rawBody`: the exact `Buffer` of the body, kept for routes whose callers sign it. It is set by the JSON parser's `verify` hook in `app/security.ts`, only for the paths listed there.
- **i18n**
  - `locale`: negotiated from `Accept-Language` by the locale middleware.
  - `t`: an i18next `TFunction` bound to `locale`.

## Relationships
- Imports the types `AuthContext`, `Caller`, `CredentialKind` and `Resolution` from `src/types/auth-context.ts`. These supply the shapes of `authContext`, `caller`, `credentialKind` and `sessionRecheck`.
- Imports `TFunction` from `i18next` for `t`.
- The doc comments name the middleware that populates these fields. These are `getAuth`, the auth guard, `requirePermissionViaCookie`, `quarantineUploadedImages`, the upload middleware's close hook, the JSON parser in `app/security.ts` and the locale middleware. They also name the readers `apiKeyLimiter` and `readUploadedImage`.

## Notes
- This is a declaration-only file. It contains no runtime code, and the top-level imports make it a module, so the `declare module` block augments Express rather than replacing it.
- Uploaded image fields should be read through `readUploadedImage`, not directly. The point is that a controller cannot tell a local path from a CDN url.
- An upload still unclaimed (`uploadClaimed` unset) when the response closes with a 4xx or 5xx is deleted by the upload middleware's close hook.
- `request.t` is the explicit form of the ambient `t` exported by `@infrastructure/i18n`. For code on the request's async chain, the ambient `t` resolves to this same binding.
- Because every field is optional, handlers must narrow before use. For example, `authContext` is `undefined` on anonymous requests.
