---
source: shared/contracts/openapi.root.yaml
source_sha256: 73345b0bbb563d5229f4023df86aa1ce111b69c91b4b14eac1d1609aae8983b1
context_sha256: 034995f6b5825cba5f0526938b902408422acb00b8d8e66236e9baf08f82996d
generated_at: 2026-12-19T04:36:03.553592+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/openapi.root.yaml

## Purpose
The root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented, multi-project contract. It holds the API-wide conventions in `info.description` and the catalogue of error codes that belong to no single module. Modules declare their own codes in their own `openapi.yaml` fragments, and a bundler merges them with this root.

## Key elements
- **`info.description`**: the prose contract for behaviour that applies to every operation and is deliberately not declared per operation.
  - **Language**: every endpoint honours `Accept-Language`, and one language is picked per request from those switched on in `GET /locales`. The language affects user-facing copy and translated entity fields. It never changes the response shape, the status code or `errors[].code`. Missing wording falls back to the default language one message at a time, and `Content-Language` and `Vary: Accept-Language` report the choice.
  - **Language exceptions**: reads with no language-dependent words (`GET /config`, the `/locales` reads) set neither header. The dictionary reads name the path's language. A caller allowed `display:Locale` whose first `Accept-Language` choice is a switched-off language gets draft text, sent with `Cache-Control: private, no-store`.
  - **Successes**: a 2xx returns the resource with no wrapper. Lists are objects (`{ items, meta }` using `PaginationMeta`, or a named key). Empty answers are `204`. Creates are `201` with a `Location` header.
  - **Errors**: every 4xx/5xx the application answers is RFC 9457 `application/problem+json`. `type` is always `about:blank`, `instance` is `urn:uuid:<request id>`, and the `errors` extension carries the machine `code`. This includes unmatched paths (404) and wrong methods (405 with `Allow`). A few statuses (400, 431, 408, 413) can come from the HTTP server layer with no body.
- **`x-error-codes`**: the root error-code catalogue. Each entry has `status` and `description`, and some also have `scope: app`. The bundler publishes the merged catalogue as a top-level vendor extension, not as an `enum` on `errors[].code`.
  - **HTTP-status-derived codes**: `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PRECONDITION_FAILED`, `VALIDATION_ERROR`, `UNPROCESSABLE_CONTENT`, `CLIENT_ERROR`, `INTERNAL_SERVER_ERROR`, `METHOD_NOT_ALLOWED`, `CONTENT_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `SERVICE_UNAVAILABLE`, `QUERY_TIMEOUT`, `RATE_LIMITED`, `TOO_MANY_REQUESTS`.
  - **Multipart limits (multer)**: `LIMIT_PART_COUNT`, `LIMIT_FILE_SIZE`, `LIMIT_FILE_COUNT`, `LIMIT_FIELD_KEY`, `LIMIT_FIELD_VALUE`, `LIMIT_FIELD_COUNT`, `LIMIT_UNEXPECTED_FILE`, `MISSING_FIELD_NAME`.
  - **Cross-route checks**: `ROLE_MANAGEMENT_REQUIRED` (needs `assign:Role`), `SESSION_IDLE` (staff session idle timeout), `ANTIBOT_VERIFICATION_FAILED`.
  - **Idempotency**: `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_IN_FLIGHT`, `IDEMPOTENCY_OUTCOME_UNKNOWN`, `IDEMPOTENCY_KEY_MISMATCH`.

## Relationships
The neighbouring files are `shared/authorization-keys.generated.yaml`, `shared/cases/request-headers.cases.yaml` and `shared/contracts/spectral.modules.yaml`. The visible content does not reference any of them directly, so the exact links are not shown here. The permission names it mentions (`display:Locale`, `assign:Role`) look like authorization keys. Per the file's own comments, module fragments contribute their `x-error-codes` to the bundled document, and routes that raise `SESSION_IDLE` or `ANTIBOT_VERIFICATION_FAILED` list those codes under their own `x-error-codes`.

## Notes
- The `Accept-Language` header is intentionally not declared per operation. Clients set it once in an interceptor, and the `info.description` paragraph is its contract.
- The version is `0.1.0` on purpose: the first real release is 1.0.0 (SemVer §4).
- Error codes are a vendor extension and not an `enum`, so adding a code is not a breaking change (Zalando guideline #112).
- Codes marked `scope: app` appear to be the application's status-derived defaults. Others, such as the idempotency, `SESSION_IDLE` and `ROLE_MANAGEMENT_REQUIRED` codes, omit it.
