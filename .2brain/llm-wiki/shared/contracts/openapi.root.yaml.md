---
source: shared/contracts/openapi.root.yaml
source_sha256: 73345b0bbb563d5229f4023df86aa1ce111b69c91b4b14eac1d1609aae8983b1
context_sha256: b9e7a34eaa6ca3954d925040ae02dba96be47d0d8aacb64f28300af6ed1e64bf
generated_at: 2026-12-14T07:31:05.637813+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/openapi.root.yaml

## Purpose
The root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented, multi-project, multi-language contract (client/server stubs, DTOs, SDKs). It holds the API-wide conventions in `info.description` and the catalogue of error codes that belong to no single module. Module-specific operations and codes live in each module's own `openapi.yaml` fragment, which a bundler merges with this root.

## Key elements
- **`info.description`**: the cross-cutting contract, deliberately not declared per operation, so generated clients don't get a redundant argument on every function. It covers:
  - **Language negotiation**: every endpoint honours `Accept-Language`, and one language is picked per request from those enabled in `GET /locales`.
    - The language affects user-facing copy, translated entity fields and `errors[].message`, but never the response shape, status code or `errors[].code`.
    - Missing wording falls back to the default language message by message.
    - `Content-Language` and `Vary: Accept-Language` are set on language-dependent answers.
    - Reads with no words in any language (`GET /config`, the `/locales` reads) set neither header, and shared caches keep one copy.
    - The two dictionary reads name the path's language in `Content-Language`.
    - Staff with `display:Locale` whose first choice is a switched-off language get draft text, `Content-Language: <draft tag>` and `Cache-Control: private, no-store`.
  - **Success shape**: no wrapper, lists are objects (`{ items, meta }` with `PaginationMeta`, or a named key), an empty answer is `204`, and a create is `201` with a `Location` header.
  - **Error shape**: RFC 9457 `application/problem+json` for every application-produced 4xx/5xx, with `type` always `about:blank`, `instance` as `urn:uuid:<request id>`, and an `errors` extension whose `code` is the machine key. This includes unmatched paths (404) and wrong methods (405 with `Allow`).
  - **HTTP-server-layer answers**: a few statuses (400, 431, 408, 413) can come from the server itself with no body.
- **`x-error-codes`**: a vendor extension mapping each code to `scope`, `status` and `description`. The bundler collects every fragment's entries into one catalogue and publishes it as the bundled document's top-level `x-error-codes`. It is deliberately not an `enum` on `errors[].code`, so adding a code is not a breaking change. The entries visible here are:
  - **HTTP-derived defaults**: `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PRECONDITION_FAILED`, `VALIDATION_ERROR`, `UNPROCESSABLE_CONTENT`, `CLIENT_ERROR`, `INTERNAL_SERVER_ERROR`, `METHOD_NOT_ALLOWED`, `CONTENT_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `SERVICE_UNAVAILABLE`, `QUERY_TIMEOUT`, `RATE_LIMITED`, `TOO_MANY_REQUESTS`.
  - **Multipart limits (multer)**: `LIMIT_PART_COUNT`, `LIMIT_FILE_SIZE`, `LIMIT_FILE_COUNT`, `LIMIT_FIELD_KEY`, `LIMIT_FIELD_VALUE`, `LIMIT_FIELD_COUNT`, `LIMIT_UNEXPECTED_FILE`, `MISSING_FIELD_NAME`.
  - **Cross-route gates**: `ROLE_MANAGEMENT_REQUIRED` (needs `assign:Role`), `SESSION_IDLE` (staff/admin idle timeout via `NODE_SESSION_IDLE_TIME_STAFF`) and `ANTIBOT_VERIFICATION_FAILED`.
  - **Idempotency**: `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_IN_FLIGHT`, `IDEMPOTENCY_OUTCOME_UNKNOWN` and `IDEMPOTENCY_KEY_MISMATCH`.

## Relationships
The provided content does not show how this file references its neighbors, so only what the content itself supports is stated:
- `shared/contracts/spectral.modules.yaml` sits beside this file in `shared/contracts/` and is related through the dependency graph, but its exact link is not visible here.
- `shared/authorization-keys.generated.yaml` and `shared/cases/request-headers.cases.yaml` are related by the graph. The root mentions permission keys (`display:Locale`, `assign:Role`), a key's `deniedCode`, and the request headers `Accept-Language` and `Idempotency-Key`. The link itself is not visible in the shown content.
- `scripts/audit/spec-drift/SKILL.md` is a graph neighbor, presumably as an audit of drift between the spec and the implementation. The shown content does not confirm this.

## Notes
- The version is `0.1.0` (alpha). A comment says the first real version is `1.0.0`, since SemVer treats `0.y.z` as initial development.
- Root-owned codes are declared here because they are raised by the kernel's session guard, the human-challenge gate or a status-derived default. Routes that can answer them still list the code under their own `x-error-codes`.
- Some entries omit `scope` (for example `ROLE_MANAGEMENT_REQUIRED`, `SESSION_IDLE`, the idempotency codes), while the HTTP-derived defaults use `scope: app`.
- `TOO_MANY_REQUESTS` is documented as sent by nothing today. It exists only to keep the status-to-code rule total.
- `errors[].code` is the stable machine key. Clients should not branch on `errors[].message`, which is translated.
