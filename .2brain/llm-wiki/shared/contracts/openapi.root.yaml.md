---
source: shared/contracts/openapi.root.yaml
source_sha256: 464472b196a4a5c44dc6eac7eadeed62981587db3d40846c6effee6ae8fa718a
context_sha256: efdee090e1d78d569c87ab40744e4ecc90531f8aac866f4e1d9de0f82e1e0d09
generated_at: 2026-12-29T05:58:26.223171+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/openapi.root.yaml

## Purpose
The root OpenAPI 3.1.0 document for the "Boilerplate API" (version `0.1.0`, AGPL-3.0-or-later). It is a codegen-oriented contract for multi-project, multi-language use (client/server stubs, DTOs, SDKs). It holds the API-wide rules and the shared catalogue of non-module error codes. Module fragments are bundled with it.

## Key elements
- **`info.description`**: the API-wide contract, written as prose and not declared per operation.
  - **Language**: every endpoint honours `Accept-Language`. One language is picked per request. It affects user-facing copy, translated entity fields and `errors[].message`, and never the response shape, status code or `errors[].code`. `Content-Language` and `Vary: Accept-Language` report the choice. `GET /config`-style reads with no words in them set neither header on success.
  - **Successes**: the resource is returned with no wrapper. Lists are objects (`{ items, meta }` with `PaginationMeta`, or a named key). An answer with nothing to say is `204`. A create is `201` with a `Location` header.
  - **Errors**: all 4xx/5xx answers are RFC 9457 `application/problem+json`, with `type` always `about:blank` and an `errors` extension carrying the machine `code`. This includes unmatched paths (404) and wrong methods (405 with `Allow`). A few statuses are answered by the HTTP server layer with no body (400/431 before routing; 408, 413, 400 mid-request).
- **`x-error-codes`**: the catalogue of error codes that belong to no module. Each entry has `status`, `description` and, for most, `scope: app`.
  - HTTP-derived defaults: `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PRECONDITION_FAILED`, `VALIDATION_ERROR`, `UNPROCESSABLE_CONTENT`, `CLIENT_ERROR`, `INTERNAL_SERVER_ERROR`, `METHOD_NOT_ALLOWED`, `CONTENT_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `SERVICE_UNAVAILABLE`, `QUERY_TIMEOUT`, `RATE_LIMITED`, `TOO_MANY_REQUESTS`.
  - Multipart limits from multer: `LIMIT_PART_COUNT`, `LIMIT_FILE_SIZE`, `LIMIT_FILE_COUNT`, `LIMIT_FIELD_KEY`, `LIMIT_FIELD_VALUE`, `LIMIT_FIELD_COUNT`, `LIMIT_UNEXPECTED_FILE`, `MISSING_FIELD_NAME`.
  - Codes raised in front of routes: `SESSION_IDLE`, `ANTIBOT_VERIFICATION_FAILED`, `REAUTH_REQUIRED`, `SECOND_FACTOR_ENROLLMENT_REQUIRED`.
  - Idempotency: `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_IN_FLIGHT`, `IDEMPOTENCY_OUTCOME_UNKNOWN`, `IDEMPOTENCY_KEY_MISMATCH`.
- **`servers`**: `http://localhost:3000` (Local) and `https://api.example.com` (Production).
- **`x-image-upload-types`**: `image/png`, `image/jpeg`, `image/webp`. These are the types every `imageUpload` part accepts.
- **Shared responses**: a comment block introduces responses the application answers on operations that never declare them. The visible content stops before the definitions.

## Relationships
- `src/modules/access/openapi.root.yaml`, `src/modules/site/openapi.root.yaml` and `src/modules/site/openapi.yaml` are module-level contracts. The comments say a module declares its own codes in its own `openapi.yaml`. The bundler collects every fragment's `x-error-codes` into this catalogue.
- `shared/contracts/spectral.modules.yaml`, `shared/contracts/authorization-keys.root.yaml`, `scripts/audit/api-standards.yaml` and `scripts/audit/api-http/SKILL.md` are neighboring contract and audit files. The visible content does not show how they interact with this file.
- `ARCHITECTURE.md` and `CLAUDE.md` are listed as graph neighbors. The visible content does not show how they relate.

## Notes
- The bundler publishes the merged catalogue as a top-level `x-error-codes` vendor extension. It is never an `enum` on `errors[].code`, so adding a code is additive and not a breaking change (Zalando guideline #112).
- The bundler writes `x-image-upload-types` onto each multipart body as `encoding.imageUpload.contentType` and then drops the key. `gen:api` reads the types back from there. Only canonical spellings are listed, so the `image/jpg` alias is not API surface.
- `Accept-Language` is deliberately not declared per operation. It would add a redundant argument to every generated function, so clients set it once in an interceptor.
- `version` is `0.1.0` (alpha, per SemVer 0.y.z). The first real version is 1.0.0.
- A few catalogue entries have no `scope: app` (for example the idempotency codes, `SESSION_IDLE`, `REAUTH_REQUIRED`).
- Some descriptions point at the installed sign-in module's tag for the re-authentication or enrolment route.
