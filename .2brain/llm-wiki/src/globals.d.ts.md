---
source: src/globals.d.ts
source_sha256: d797f4478ff122d8f260349491cadbc56f0adcdf403dde637cf3c45458f9f45a
context_sha256: 5930e651b267ee0d5265d47eff0c614c518302dcedb34a3b70bb5e2f402b4a56
generated_at: 2026-12-24T04:20:05.051167+00:00
model: claude-code:claude-sonnet-5-5
---

# src/globals.d.ts

## Purpose
Ambient type augmentation for Express. It adds optional fields to `Request` in `express-serve-static-core`, so handlers can see what middleware attaches (auth context, request id, locale, uploaded-image info, raw body) without importing anything at each call site.

## Key elements
All fields are optional properties on `Request`.

**Auth and credentials**
- `authContext?: AuthContext`: transport-safe auth DTO, available after the auth middleware runs.
- `caller?: Caller`: the same caller in TENANT scope, resolved once by the auth guard. It is set together with `authContext` for a session or personal token, and alone for an API key. It is absent for anonymous requests. Platform-scope questions are resolved inside the guard and never travel on the request.
- `credentialId?: string`: public id of the resolved credential (`sk_` or `pat_` plus 8 characters). It is set only on the credential path, not for sessions. It feeds `CallerContext.actorCredentialId` for audit and is the key `apiKeyLimiter` uses for its budget.
- `credentialKind?: CredentialKind`: which credential family `getAuth` resolved. Guards read it to tell a person from a machine.
- `sessionVia?: 'bearer' | 'cookie'`: whether the human session came from the `Authorization` header or a cookie.
- `sessionIdle?: boolean`: set by `getAuth` when the refused credential was a staff session that idled out.
- `refusalLogged?: boolean`: set by `noteMiss` so the following 401 does not log the request twice.
- `sessionRecheck?: () => Promise<Resolution<AuthContext | undefined>>`: set by `requirePermissionViaCookie` for SSE streams. It re-answers who the session is for as long as its family lives.

**Request identity**
- `requestId?`, `clientRequestId?`: the server request id, and the caller's own well-formed `x-request-id` kept for correlation only.

**Uploads**
- `storedImageUrls?` and `storedThumbnailUrls?`: set when `quarantineUploadedImages` ran the pipeline inline because no broker was available.
- `quarantinedImageKeys?`: set when a broker is configured. The digest happens later in the worker.
- `uploadClaimed?`: set once a write takes ownership of the upload (`claimUpload`). An unclaimed upload is deleted by the upload middleware's close hook when the response closes with a 4xx or 5xx.

**Other**
- `rawBody?: Buffer`: the exact request bytes, kept for routes whose callers sign the body. It is set by the JSON parser's `verify` hook in `src/app/security.ts`, only for the paths listed there.
- `locale?: string`: negotiated from `Accept-Language` by the locale middleware.
- `t?: TFunction`: i18next `t` bound to `request.locale`.

## Relationships
- Imports the types `AuthContext`, `Caller`, `CredentialKind` and `Resolution` from `src/types/auth-context.ts`. These types define the shape of the auth-related fields above.
- The file imports `TFunction` from `i18next`. The doc comments name the middleware that populates the fields (`getAuth`, `noteMiss`, `requirePermissionViaCookie`, the upload middleware, the locale middleware), but those files are not part of this graph.

## Notes
- The file declares types only. Nothing is populated here, and every field is optional, so consumers must handle `undefined`.
- Upload URLs and keys should be read through `readUploadedImage`, not directly. That way a controller cannot tell a local path from a CDN URL, or an inline run from a brokered one.
- `storedImageUrls` and `quarantinedImageKeys` are mutually exclusive in practice. Which one is set depends on whether a broker is configured.
- Use `rawBody`, not `JSON.stringify(request.body)`, for signature checks.
- A request carrying a caller with no `credentialKind` (for example an SSE cookie guard) is refused by the identity guards, by platform rules and by step-up.
- `request.t` is the explicit form of the ambient `t` exported by `@infrastructure/i18n`.
