---
source: shared/contracts/openapi.root.yaml
source_sha256: 73345b0bbb563d5229f4023df86aa1ce111b69c91b4b14eac1d1609aae8983b1
context_sha256: d8cdf8fc2efc294dae2954718ecd967b0f27a5a1924f73f00de87cb26bcbda1b
generated_at: 2026-12-14T10:20:48.968298+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/openapi.root.yaml

## Purpose
Root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented contract. It holds the API-wide `info` and the conventions that apply to every operation. It also holds the error-code catalogue for codes that belong to no single module. Module-owned fragments are bundled into it.

## Key elements
- **`info.description`**: the cross-cutting contract, written once so it is not repeated on every operation. It covers:
  - **Language negotiation**: every endpoint honours `Accept-Language`. One language is picked per request from the languages switched on in `GET /locales`. It affects user-facing copy, translated entity fields and `errors[].message`, never response shape, status or `errors[].code`. Unsupported languages fall back to the default. `Content-Language` and `Vary: Accept-Language` report the pick.
  - **Language exceptions**: reads with no words in any language (`GET /config`, the `/locales` reads) set neither header and are cached as one shared copy. The two dictionary reads name the path's language in `Content-Language`. Staff with `display:Locale` whose first `Accept-Language` choice is a switched-off language get draft text, with `Cache-Control: private, no-store`.
  - **Success shape**: a 2xx returns the resource with no wrapper. Lists are objects (`{ items, meta }` with `PaginationMeta`, or a named key). Empty answers are `204`. Creates are `201` with `Location`.
  - **Errors**: every 4xx/5xx the app answers is RFC 9457 `application/problem+json`, with `type: about:blank`, `title`, `status`, `detail`, `instance` (`urn:uuid:<request id>`) and an `errors` extension whose `code` is the machine key. This includes unmatched paths (404) and wrong methods (405 with `Allow`). A few statuses come bare from the HTTP server layer (400/431 before routing; 408, 413 and 400 mid-request).
- **`x-error-codes`**: the root catalogue of error codes, each with `status` and `description`, and in most cases `scope: app`. The bundler merges every fragment's `x-error-codes` into one top-level `x-error-codes` extension. The codes visible here are:
  - **Status-derived**: `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PRECONDITION_FAILED`, `VALIDATION_ERROR`, `UNPROCESSABLE_CONTENT`, `CLIENT_ERROR`, `INTERNAL_SERVER_ERROR`, `METHOD_NOT_ALLOWED`, `CONTENT_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `SERVICE_UNAVAILABLE`, `QUERY_TIMEOUT`, `RATE_LIMITED`, `TOO_MANY_REQUESTS`.
  - **Multipart limits (multer)**: `LIMIT_PART_COUNT`, `LIMIT_FILE_SIZE`, `LIMIT_FILE_COUNT`, `LIMIT_FIELD_KEY`, `LIMIT_FIELD_VALUE`, `LIMIT_FIELD_COUNT`, `LIMIT_UNEXPECTED_FILE`, `MISSING_FIELD_NAME`.
  - **Gate and guard codes (no `scope`)**: `ROLE_MANAGEMENT_REQUIRED`, `SESSION_IDLE`, `ANTIBOT_VERIFICATION_FAILED`.
  - **Idempotency**: `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_IN_FLIGHT`, `IDEMPOTENCY_OUTCOME_UNKNOWN`, `IDEMPOTENCY_KEY_MISMATCH`.

## Relationships
The neighbors are the module fragments that make up the rest of the API: `access`, `account` and `site` (each with an `openapi.root.yaml`), plus `api-keys`, `audit-logs`, `locales`, `notes`, `observability`, `site`, `users` and `webhooks` (each with an `openapi.yaml`). The file's comments say each module declares its own error codes in its own `openapi.yaml`, and the bundler collects all of them into the published catalogue. The root keeps only the codes that belong to no module. Routes that can answer `SESSION_IDLE` or `ANTIBOT_VERIFICATION_FAILED` still list them under their own `x-error-codes`. The locales module backs the language negotiation, since `GET /locales` defines which languages are switched on.

## Notes
- The version is `0.1.0` because this is alpha. The first real version is 1.0.0 (SemVer: `0.y.z` is initial development).
- `Accept-Language` is deliberately not declared per operation, because that would add a redundant argument to every generated client function. The `info.description` paragraph is its contract.
- The error-code catalogue is published as a vendor extension, never as an `enum` on `errors[].code`, so adding a code is additive and not a breaking change (Zalando guideline #112).
- `errors[].code` is the machine-readable key. `title` is always the English status phrase, and the translated sentence is in `detail`.
- Some codes, such as `RATE_LIMITED`, carry `Retry-After`. `RATE_LIMITED` also carries `details.retryAfter`.
