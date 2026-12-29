---
source: src/globals.d.ts
source_sha256: 730c55a3f6abd187ab17b1ecf32a7f91c0bff135c57616badcb479e011daa132
context_sha256: 5930e651b267ee0d5265d47eff0c614c518302dcedb34a3b70bb5e2f402b4a56
generated_at: 2026-12-29T05:14:04.044128+00:00
model: claude-code:claude-sonnet-5-5
---

# src/globals.d.ts

## Purpose
Ambient type augmentation for Express. It extends `Request` in `express-serve-static-core` with the fields that middleware attaches at runtime: auth context, credential metadata, request ids, upload results, raw body and locale. Every handler sees these fields without importing anything at the call site.

## Key elements
All fields are optional and live on the augmented `Request` interface.

**Auth and identity**
- `authContext?: AuthContext`: the transport-safe auth DTO, available after the auth middleware runs.
- `caller?: Caller`: the same caller in TENANT scope, resolved once by the auth guard. It is set together with `authContext` for a session or personal token, alone for an API key, and absent for an anonymous request. Platform-scope questions are resolved inside the guard and never travel on the request.
- `credentialId?: string`: the public id of the resolved credential (`sk_` or `pat_` plus eight characters). It is set only on the credential path and is absent for a session. It feeds `CallerContext.actorCredentialId` for the audit trail, and `apiKeyLimiter` uses it to key its rate-limit budget.
- `credentialKind?: CredentialKind`: which credential family `getAuth` resolved. The guards read it to tell a person from a machine. A caller with no kind (the SSE cookie guard sets none, on purpose) is refused by the identity guards, by a platform rule and by step-up.
- `sessionVia?: 'bearer' | 'cookie'`: which credential carried the human session. It is absent for anonymous requests, credential requests and SSE-cookie-resolved requests.
- `sessionIdle?: boolean`: set by `getAuth` when it refused a staff session that had idled out.
- `refusalLogged?: boolean`: marks that a refused credential has already been logged, so the following 401 does not log it again.
- `sessionRecheck?: () => Promise<Resolution<AuthContext | undefined>>`: set by `requirePermissionViaCookie` for SSE streams. It re-answers who the session is for as long as the session family lives, whatever happens to the cookie.

**Request correlation**
- `requestId?: string`: the request id.
- `clientRequestId?: string`: the caller's own well-formed `x-request-id`, kept for correlation and never used as the request id.

**Uploads**
- `storedImageUrls?` and `storedThumbnailUrls?`: image and thumbnail URLs, set only when no broker was available and `quarantineUploadedImages` ran the pipeline inline.
- `quarantinedImageKeys?`: quarantine keys, set only when a broker is configured. The digest happens later in the worker.
- All three should be read through `readUploadedImage`, not directly.
- `uploadClaimed?: boolean`: set by `claimUpload` once a write takes ownership of the upload. If the upload is still unclaimed when the response closes with a 4xx or 5xx, the upload middleware's close hook deletes it.

**Body and i18n**
- `rawBody?: Buffer`: the body exactly as received, for routes whose callers sign it. It is set by the JSON parser's `verify` hook in `app/security.ts`, and only for the paths listed there.
- `locale?: string`: the locale negotiated from `Accept-Language` by the locale middleware.
- `t?: TFunction`: the i18next `t` bound to `request.locale`.

## Relationships
- It imports the types `AuthContext`, `Caller`, `CredentialKind` and `Resolution` from `src/types/auth-context.ts`. These types define `authContext`, `caller`, `credentialKind` and `sessionRecheck`.
- It imports `TFunction` from `i18next` for `t`.
- The comments name the code that sets or reads these fields: `getAuth`, `requirePermissionViaCookie`, `apiKeyLimiter`, `quarantineUploadedImages`, `claimUpload`, `readUploadedImage`, the upload middleware, the locale middleware and `app/security.ts`. This file declares only types and contains no runtime code.

## Notes
- Every field is optional, so handlers must check for presence. Which fields are set depends on the credential path: session, API key, personal token, anonymous or SSE-cookie.
- `request.t` is the explicit form of the ambient `t` from `@infrastructure/i18n`. The comments say the ambient `t` resolves to the same binding for code on the request's async chain.
- Because the file has top-level imports, it is a module. The augmentation therefore works through `declare module 'express-serve-static-core'` and not as a global declaration.
