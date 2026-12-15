---
source: shared/cases/request-headers.cases.yaml
source_sha256: ef1c6c0b5444ec5315cb01ff9e81334acc7a29c219d5e908751cd771dde1928c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T10:19:15.473895+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/request-headers.cases.yaml

## Purpose
A shared, data-only table of test cases for two request-header readers: how a write interprets `If-Match` (RFC 9110 §13.1.1) and how `x-request-id` is handled. Each case supplies a header value and the expected outcome, so any implementation can be checked against the same behavior.

## Key elements
- **`cases:`** – the single top-level list. Every entry has `name`, `kind`, optional `header`, and the expected fields for that kind.
- **`kind: if-match`** cases – `expect` is one of:
  - `unconditional`: no header, so the write runs without a check.
  - `any`: header is `*` (surrounding spaces are tolerated).
  - `tags`: the exact entity-tags listed, with quotes and any `W/` prefix kept, given in `tags`.
- **`kind: request-id`** cases – inputs are `header` and `trustedIngress` (true/false). Expected fields are:
  - `clientRequestId`: `kept` or `dropped`.
  - `requestId`: `generated` (a fresh id) or `client` (the client's id is used).

## Behavior covered
- **If-Match**
  - A comma-separated list is split and trimmed.
  - Weak tags keep `W/`, so they never equal strong tags.
  - `""` is a valid tag.
  - Unparseable headers give `tags` with an empty list, so nothing matches and the write is refused (412) rather than run unconditionally. Unparseable inputs are: unquoted tags, `*` mixed with a tag, a trailing comma, and an empty header.
- **Request-id**
  - A canonical hyphenated UUID, of any version and in either case, is kept as the client id.
  - Anything else is dropped: non-UUID text, a trailing newline, trailing text, no hyphens, a non-hex digit, or a missing header.
  - The service answers with a generated id unless `trustedIngress` is true and the id is valid, in which case the client id is used.

## Relationships
No graph neighbors. The file is standalone data, and the consumers that load it are not visible here.

## Notes
- The newline case (`"...000\n"` in double quotes) exists because `$` must not match before a trailing newline. Implementations using a naive end-anchor regex will wrongly accept it.
- A malformed id is dropped even behind a trusted ingress.
- A missing `header` is meaningful: it means no header sent, not an empty one. The `if-match` empty-string case is separate and gives `tags: []`.
