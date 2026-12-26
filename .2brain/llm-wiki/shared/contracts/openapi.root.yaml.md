---
source: shared/contracts/openapi.root.yaml
source_sha256: 7a2adb3d83c81af766f8f31fcfc41f703d1c236aca9bf497ba963358f11a3823
context_sha256: fcd56195e8351b3d72daf39c099e3a7ff3f1184984d168461a1f9c366a7b086e
generated_at: 2026-12-24T23:37:49.893541+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/openapi.root.yaml

## Purpose
Root OpenAPI 3.1.0 contract ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented, multi-project API. It sets the cross-cutting rules that apply to every operation: language negotiation, response shapes, and error format. It also declares the error codes that belong to no single module. Module fragments are merged into it by a bundler.

## Key elements
- **`info.description`**: the contract for behaviors that are deliberately not declared per operation.
  - **Language**: `Accept-Language` picks one language per request from the languages enabled in `GET /locales`. It affects `errors[].message` and translated fields such as `title` and `description`. It never changes the response shape, the status code, or `errors[].code`. Missing wording falls back to the default language one message at a time. `Content-Language` and `Vary: Accept-Language` report the pick.
  - **Language-neutral reads**: `GET /config`, the `/locales` reads, and any route that says so set neither header. The two dictionary reads (`/locales/{locale}/messages` and `/dictionary`) set `Content-Language` to the language of the path.
  - **Staff draft preview**: a caller with `readAll:Locale` whose first `Accept-Language` choice is a switched-off language gets draft text. That answer carries `Cache-Control: private, no-store` and is never stored by the server.
  - **Successes**: a 2xx returns the resource itself with no wrapper. Lists are objects (`{ items, meta }` with `PaginationMeta`, or a named key such as `{ methods }`). Empty answers are `204`. Creates are `201` with a `Location` header.
  - **Errors**: every 4xx/5xx the application answers is RFC 9457 `application/problem+json`. It has `type: about:blank`, `title`, `status`, `detail`, `instance` (`urn:uuid:<request id>`), and an `errors` extension whose `code` is the machine key. This covers unmatched paths (404) and wrong methods (405 with `Allow`). Probes, the Prometheus text, and the security contact file are named non-JSON exceptions.
  - **Server-layer statuses**: the HTTP server may answer 400, 431, 408 and 413 itself, with no body.
- **`x-error-codes`**: the catalogue of error codes that belong to no module. Each entry has `status` and `description`, and most have `scope: app`. The visible entries are:
  - **Status defaults**: `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PRECONDITION_FAILED` (`If-Match`), `VALIDATION_ERROR` and `UNPROCESSABLE_CONTENT` (422), `CLIENT_ERROR`, `INTERNAL_SERVER_ERROR`, `METHOD_NOT_ALLOWED`, `CONTENT_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`.
  - **Multipart limits (multer)**: `LIMIT_PART_COUNT`, `LIMIT_FILE_SIZE`, `LIMIT_FILE_COUNT`, `LIMIT_FIELD_KEY`, `LIMIT_FIELD_VALUE`, `LIMIT_FIELD_COUNT`, `LIMIT_UNEXPECTED_FILE`, `MISSING_FIELD_NAME`.
  - **Availability and rate limits**: `SERVICE_UNAVAILABLE` and `QUERY_TIMEOUT` (503, with `Retry-After`), `RATE_LIMITED` and `TOO_MANY_REQUESTS` (429).
  - **Kernel guards**: `ROLE_MANAGEMENT_REQUIRED` (403, needs `assign:Role`), `SESSION_IDLE` (401, staff or admin idle timeout), `ANTIBOT_VERIFICATION_FAILED` (403).
  - **Idempotency (`Idempotency-Key`)**: `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_IN_FLIGHT`, `IDEMPOTENCY_OUTCOME_UNKNOWN`, `IDEMPOTENCY_KEY_MISMATCH`.
  - The list is cut off in the visible portion, so more entries and the rest of the file (paths, components, and so on) are not covered here.

## Relationships
The neighbor files are the module fragments and shared rule files that this root document is bundled with. Only the following is visible in the file's content:
- **Module fragments**: the `openapi.yaml` and `openapi.root.yaml` files under `src/modules/` (access, account, locales, notes, observability, personal-tokens, site, users, webhooks). The bundler collects each fragment's `x-error-codes` and publishes the combined catalogue as the bundled document's top-level `x-error-codes`. Modules declare their own codes the same way. `GET /locales`, `/locales/{locale}/messages`, `/dictionary`, the note read and `GET /config` are named in the description, and these modules presumably define them.
- **`shared/authorization-keys.generated.yaml`, `shared/rules/rate-limits.yaml`, `shared/cases/log-redaction.cases.yaml`**: no direct reference appears in the visible content. The root mentions permission keys such as `readAll:Locale` and `assign:Role`, and rate-limit budgets, which presumably relate to the first two.

## Notes
- The `Accept-Language` header is intentionally not declared per operation. The description is its contract, and clients are expected to set it once in an interceptor.
- Error codes are published only as the `x-error-codes` vendor extension and never as an `enum` on `errors[].code`. This keeps new codes additive rather than a breaking change (Zalando guideline #112).
- Version `0.1.0` is alpha. The first real version is `1.0.0`.
- The file refers to `docs/reference/responses.md` for response conventions.
