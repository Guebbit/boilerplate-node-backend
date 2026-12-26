---
source: src/globals.d.ts
source_sha256: d797f4478ff122d8f260349491cadbc56f0adcdf403dde637cf3c45458f9f45a
context_sha256: 5930e651b267ee0d5265d47eff0c614c518302dcedb34a3b70bb5e2f402b4a56
generated_at: 2026-12-24T23:41:05.687069+00:00
model: claude-code:claude-sonnet-5-5
---

# src/globals.d.ts

## Purpose
Ambient type augmentation for Express. It adds the fields that middleware attaches to `Request` (auth context, request id, locale, upload results, raw body) to the `express-serve-static-core` module. Handlers can then read these fields without importing anything. The file has no runtime code. Despite the module doc mentioning `Response`, only `Request` is augmented here.

## Key elements
All members are optional fields on `Request`.

**Authentication and caller**
- `authContext?: AuthContext` – transport-safe auth DTO, available after the auth middleware runs.
- `caller?: Caller` – the caller as authorization sees them, in tenant scope. It is resolved once by the auth guard. It is set together with `authContext` for a session or personal token, alone for an API key, and absent when anonymous. Platform-scope questions are resolved inside the guard and are not carried on the request.
- `credentialId?: string` – public id of the resolved credential (`sk_`/`pat_` plus 8 characters). It is set only on the credential path. It feeds `CallerContext.actorCredentialId` for auditing and is used by `apiKeyLimiter` to key rate limits.
- `credentialKind?: CredentialKind` – which credential family `getAuth` resolved. The identity guards, platform rules and step-up refuse a request that has a caller but no kind.
- `sessionVia?: 'bearer' | 'cookie'` – which credential carried the human session.
- `sessionIdle?: boolean` – set by `getAuth` when a refused staff session idled out.
- `refusalLogged?: boolean` – set by `noteMiss` so the following 401 is not logged twice.
- `sessionRecheck?: () => Promise<Resolution<AuthContext | undefined>>` – set by `requirePermissionViaCookie` for SSE streams. It re-answers who the session is.

**Request identity and locale**
- `requestId?`, `clientRequestId?` – the request id, and the caller's own well-formed `x-request-id`, which is kept for correlation only.
- `locale?: string` – negotiated from `Accept-Language` by the locale middleware.
- `t?: TFunction` – i18next `t` bound to `request.locale`.

**Uploads and body**
- `storedImageUrls?`, `storedThumbnailUrls?` – set when the upload pipeline ran inline because no broker was available.
- `quarantinedImageKeys?` – set when a broker is configured. The digest happens later in the worker.
- `uploadClaimed?: boolean` – set by `claimUpload`. An unclaimed upload is deleted by the upload middleware's close hook when the response is a 4xx or 5xx.
- `rawBody?: Buffer` – the exact request bytes, for routes whose callers sign the body. It is set by the JSON parser's `verify` hook in `src/app/security.ts`, and only for the paths listed there.

## Relationships
- Imports the types `AuthContext`, `Caller`, `CredentialKind` and `Resolution` from `src/types/auth-context.ts`. They type `authContext`, `caller`, `credentialKind` and `sessionRecheck`.
- Imports `TFunction` from `i18next` for `t`.
- The comments name other code that populates or reads these fields: `getAuth`, `noteMiss`, `requirePermissionViaCookie`, `claimUpload`, `quarantineUploadedImages`, `readUploadedImage`, `apiKeyLimiter`, and the locale and upload middleware. Those files are not shown here.

## Notes
- Every field is optional. Whether it is set depends on which middleware ran and which credential path the request took.
- Read uploaded images through `readUploadedImage`, not through the `stored*` or `quarantined*` fields directly. The wrapper hides whether a value is a local path, a CDN URL or a quarantine key.
- Use `rawBody` rather than `JSON.stringify(request.body)` for signature checks, because the signature covers the original bytes.
- The top-level `import type` statements make this file a module. That is why the `declare module` block augments `express-serve-static-core` instead of replacing it.
