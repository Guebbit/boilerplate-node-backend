---
source: shared/cases/request-headers.cases.yaml
source_sha256: ef1c6c0b5444ec5315cb01ff9e81334acc7a29c219d5e908751cd771dde1928c
context_sha256: 2a88736e3f167c159c4f844ecb84b950245555befd2e88bf24e18c9e7663c3bc
generated_at: 2026-12-14T07:29:33.690660+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/request-headers.cases.yaml

## Purpose
A shared, language-neutral table of test cases for how the service interprets two request headers: `If-Match` (RFC 9110 §13.1.1) and `x-request-id`. Each case gives an input header and the expected parsed outcome, so every implementation can be checked against the same expectations.

## Key elements
The file has one top-level `cases:` list. Each entry has a `name` and a `kind`.

- **`kind: if-match`**: has an optional `header` and an `expect` value:
  - `unconditional`: no header, so the write runs with no check.
  - `any`: header is `*`, with surrounding spaces tolerated. Any current version matches.
  - `tags`: the header is a comma-separated list of entity-tags, with a `tags` list holding the parsed values. Quotes and the `W/` weak prefix are kept, and the items are trimmed.
- **`kind: request-id`**: has an optional `header`, plus:
  - `trustedIngress` (bool).
  - `clientRequestId`: `kept` or `dropped`.
  - `requestId`: `generated` (a fresh id) or `client` (the caller's id is used).

## Behaviors covered
- `If-Match` values that do not parse give `tags: []`. These are an unquoted tag, `*` mixed with a tag, a trailing comma and an empty header. Nothing matches, so the write is refused (412) instead of running unconditionally.
- An empty quoted tag `""` is a valid tag.
- A weak tag `W/"a"` is kept as written, so it never equals a strong tag.
- A canonical UUID is kept as the client id, in either case and of any version.
- The service issues a fresh `requestId` unless `trustedIngress: true`. Then the client's UUID becomes the request id.
- Malformed ids are dropped even behind a trusted ingress. These include non-UUID text, no hyphens, a non-hex digit, trailing text, and a trailing newline (`$` must not match before a trailing newline).
- A missing header means no client id.

## Relationships
`shared/contracts/openapi.root.yaml` is the listed graph neighbor. The cases file itself contains no reference to it. It is presumably the API contract these header rules apply to.

## Notes
- Cases are data only. The file defines no parser, and the runner that consumes it is not visible here.
- The `if-match` and `request-id` kinds use different field sets, so a consumer has to branch on `kind`.
