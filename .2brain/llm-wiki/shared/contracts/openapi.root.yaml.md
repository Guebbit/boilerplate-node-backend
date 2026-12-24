---
source: shared/contracts/openapi.root.yaml
source_sha256: 7a2adb3d83c81af766f8f31fcfc41f703d1c236aca9bf497ba963358f11a3823
context_sha256: e0b7ff1413ac65878ca1e7a1dad1abfb11c01b61833cc9b4f118b6a9543cfcfb
generated_at: 2026-12-24T23:25:49.833516+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/openapi.root.yaml

## Purpose
The root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented contract meant for multi-project, multi-language use (client/server stubs, DTOs, SDKs). It holds the API-wide conventions in prose and the error-code catalogue that belongs to no single module. Per-module `openapi.yaml` fragments are bundled with it.

## Key elements
- **`info.description`**: the contract for behavior that applies to every operation and is deliberately not declared per operation:
  - **Language negotiation**: `Accept-Language` is honoured with q-weights and region tags. One language is picked per request from the languages switched on in `GET /locales`. It affects user-facing copy and translated fields, not shape, status or `errors[].code`. Missing wording falls back to the default language. `Content-Language` and `Vary: Accept-Language` report the pick.
  - **Language exceptions**: reads with no language-specific content (`GET /config`, the `/locales` reads) set neither header. The two dictionary reads name the path's language. Staff with `readAll:Locale` can read draft languages, and those answers are `Cache-Control: private, no-store`.
  - **Success shapes**: no wrapper. Lists are objects, either `{ items, meta }` (with `PaginationMeta`) or a named key. Empty answers are `204`. Creates are `201` with a `Location` header.
  - **Errors**: RFC 9457 `application/problem+json` for every 4xx/5xx the application answers. This includes unmatched paths (404) and wrong methods (405 with `Allow`). `type` is always `about:blank`, and the `errors` extension carries the machine `code`. Statuses the HTTP server layer answers itself with no body are listed (400/431/408/413).
- **`x-error-codes`**: the catalogue of codes owned by the root. Each entry has a `status` and `description`, and most have `scope: app`. The bundler merges every fragment's `x-error-codes` into one catalogue. It is published as a top-level vendor extension, never as an `enum` on `errors[].code`, so new codes are additive (Zalando guideline #112). Codes visible here:
  - HTTP-derived defaults: `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PRECONDITION_FAILED`, `VALIDATION_ERROR`, `UNPROCESSABLE_CONTENT`, `CLIENT_ERROR`, `INTERNAL_SERVER_ERROR`, `METHOD_NOT_ALLOWED`, `CONTENT_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`.
  - Multipart (multer) limits: `LIMIT_PART_COUNT`, `LIMIT_FILE_SIZE`, `LIMIT_FILE_COUNT`, `LIMIT_FIELD_KEY`, `LIMIT_FIELD_VALUE`, `LIMIT_FIELD_COUNT`, `LIMIT_UNEXPECTED_FILE`, `MISSING_FIELD_NAME`.
  - Capacity and rate: `SERVICE_UNAVAILABLE`, `QUERY_TIMEOUT`, `RATE_LIMITED`, `TOO_MANY_REQUESTS`. Some of these carry `Retry-After`.
  - Cross-cutting guards: `ROLE_MANAGEMENT_REQUIRED`, `SESSION_IDLE`, `ANTIBOT_VERIFICATION_FAILED`.
  - Idempotency: `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_IN_FLIGHT`, `IDEMPOTENCY_OUTCOME_UNKNOWN`, `IDEMPOTENCY_KEY_MISMATCH`. The visible content is cut off in the middle of this group's last entry.

## Relationships
The listed neighbors are not referenced in the visible portion of the file, so only these links are supported by it:
- `src/modules/admin-key/openapi.yaml`, `src/modules/notes/openapi.yaml` and `src/modules/site/openapi.yaml` are the module fragments. The comments say each fragment declares its own `x-error-codes` the same way, and the bundler merges them with the root's. Routes that can answer a root-owned code (such as `SESSION_IDLE` or `ANTIBOT_VERIFICATION_FAILED`) list it under their own `x-error-codes`.
- No interaction with the other neighbors is visible in the shown content. These are `shared/contracts/spectral.modules.yaml`, the `shared/cases/*` files, `shared/rules/*` and `shared/authorization-keys.generated.yaml`.

## Notes
- The `Accept-Language` header is intentionally not declared per operation. The `info.description` paragraph is its contract, and clients set it once in an interceptor.
- Version `0.1.0` is alpha. The comment says the first real version is `1.0.0` (SemVer §4).
- Codes marked `scope: app` are the application-wide defaults. Codes without `scope` (such as the idempotency and `SESSION_IDLE` codes) are described as raised by the kernel's session guard or the human-challenge gate in front of routes.
- `FORBIDDEN` notes that a key's own `deniedCode` can replace the default with a more specific code.
