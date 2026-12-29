---
source: shared/contracts/openapi.root.yaml
source_sha256: cf2a48f748d9ea4c27b49ce6355a4734d3bc61e3516d7b1015198b9b347f0029
context_sha256: 47afde55e04f9e7223ab73d444bad00bd05c47211f439faa1b2177a09ba2167b
generated_at: 2026-12-29T05:11:31.274736+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/openapi.root.yaml

## Purpose
The root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented, multi-language contract. It holds the cross-cutting API rules and the shared catalogue of error codes that belong to no single module. Module-specific paths and codes live in each module's own `openapi.yaml` fragment, and a bundler merges the fragments with this root.

## Key elements
- **`info.description`**: the written contract for behaviour that applies to every operation.
  - **Language**: every endpoint honours `Accept-Language`, and one language is picked per request. It affects user-facing copy such as `errors[].message` and translated entity fields. It never affects the response shape, the status code, or `errors[].code`. `Content-Language` and `Vary: Accept-Language` report the choice. `GET /config`-style reads with no wording set neither header.
  - **Successes**: the resource is returned with no wrapper. Lists are objects, either `{ items, meta }` (`meta` is `PaginationMeta`) or a named key. An empty answer is `204`. A create is `201` with a `Location` header.
  - **Errors**: every 4xx and 5xx from the application is RFC 9457 `application/problem+json`. The fields are `type` (always `about:blank`), `title`, `status`, `detail`, `instance` (`urn:uuid:…`) and an `errors` extension carrying the machine `code`. This includes unmatched paths (404) and wrong methods (405 with `Allow`). A few HTTP-server-layer failures (400, 431, 408, 413) can come back with no body.
  - **`Accept-Language`**: it is deliberately not declared per operation. The description paragraph is its contract.
- **`x-error-codes`**: the catalogue of app-wide codes, each with `status`, `description`, and sometimes `scope: app`. The bundler collects every fragment's `x-error-codes` and publishes them as a top-level vendor extension. It is never an `enum` on `errors[].code`, so adding a code is not a breaking change.
  - **Generic HTTP-derived codes**: `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PRECONDITION_FAILED`, `VALIDATION_ERROR`, `UNPROCESSABLE_CONTENT`, `CLIENT_ERROR`, `INTERNAL_SERVER_ERROR`, `METHOD_NOT_ALLOWED`, `CONTENT_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `SERVICE_UNAVAILABLE`, `QUERY_TIMEOUT`, `RATE_LIMITED`, `TOO_MANY_REQUESTS`.
  - **Multipart limits (multer)**: `LIMIT_PART_COUNT`, `LIMIT_FILE_SIZE`, `LIMIT_FILE_COUNT`, `LIMIT_FIELD_KEY`, `LIMIT_FIELD_VALUE`, `LIMIT_FIELD_COUNT`, `LIMIT_UNEXPECTED_FILE`, `MISSING_FIELD_NAME`.
  - **Gate codes raised in front of routes**: `SESSION_IDLE`, `ANTIBOT_VERIFICATION_FAILED`, the four `IDEMPOTENCY_*` codes, `REAUTH_REQUIRED`, `SECOND_FACTOR_ENROLLMENT_REQUIRED`. These have no `scope`.
- **`servers`**: `http://localhost:3000` (Local) and `https://api.example.com` (Production).
- **`x-image-upload-types`**: `image/png`, `image/jpeg`, `image/webp`, the accepted types for every `imageUpload` multipart part.
- **Shared responses section**: it begins after the visible content. It is described as application-answered responses for operations that never declare them. I can't describe it further from what is visible.

## Relationships
- `src/modules/admin-key/openapi.yaml` and `src/modules/site/openapi.yaml` are module fragments. Their own `x-error-codes` are merged with this root's catalogue by the bundler. Routes that can raise root-owned codes such as `SESSION_IDLE` and `ANTIBOT_VERIFICATION_FAILED` still list them under their own `x-error-codes`.
- `shared/contracts/spectral.yaml` and `scripts/audit/api-standards.yaml` are the lint and audit rules for contracts of this kind. The root file's comments cite Zalando API guideline #112.
- `shared/cases/request-headers.cases.yaml` relates to the header behaviour (such as `Accept-Language`) that this file documents.
- `info.description` points to `docs/reference/responses.md`.

## Notes
- The bundler removes `x-image-upload-types` from the output. It writes the values onto each multipart body as `encoding.imageUpload.contentType`, and `gen:api` reads them from there.
- `image/jpg` is deliberately left out of `x-image-upload-types`. It is a tolerated alias on the backend, not API surface.
- The version `0.1.0` is alpha. The first real version is `1.0.0`, following SemVer §4.
- Codes with `scope: app` are generic. Codes without it are specific to the gates that raise them.
- A key's own `deniedCode` can replace the default `FORBIDDEN` code with a more specific one.
