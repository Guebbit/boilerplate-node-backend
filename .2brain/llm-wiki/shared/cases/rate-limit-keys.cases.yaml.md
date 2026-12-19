---
source: shared/cases/rate-limit-keys.cases.yaml
source_sha256: 21eb2f7d8d1c547cd71ef4c2f1bcccc8e68e7bc23bd4a3ef946c183e864ffa17
context_sha256: 32253ad8052a46dea0ce14c076e7241d3597d570d1677bf8348abdeb27167703
generated_at: 2026-12-19T04:35:26.380663+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/rate-limit-keys.cases.yaml

## Purpose
A shared, data-driven table of test cases describing how a request is bucketed by a rate-limit budget. Each case supplies an input (IP, optionally a request body and a test root secret) and the expected bucket key. Because it is plain YAML, any implementation or test suite can consume it to check the same bucketing behaviour.

## Key elements
Every case lives under the top-level `cases:` list and has `name`, `kind`, optional `ip`, optional `body`/`root`, and the expected `key`. There are three `kind`s:

- **`address`**: the plain address key.
  - IPv4 is used as is.
  - IPv6 is masked to its /56, which is the express-rate-limit default.
  - An IPv4-mapped IPv6 address is unwrapped to IPv4 first.
- **`block`**: the wider block key.
  - IPv4 maps to a /24 and IPv6 to a /48.
  - IPv4-mapped IPv6 is unwrapped first, including the hex spelling (`::ffff:cb00:7105`).
  - A request with no `ip` gets the key `unknown`.
- **`identity`**: a budget keyed on a submitted email.
  - The key is the keyed HMAC of the normalised address under the `rate-limit` purpose, shown as a 64-hex digest. If no address can be taken from the body, the key is `anon:<block>`.
  - `root` is the pseudonym root. It is test-only and public (`shared-cases-root-secret-do-not-use-in-production-0001`).
  - `body.email` is lowercased and trimmed before hashing. `body.username` is keyed the same way.

Covered edge cases:
- Two addresses in the same /56 share a key, and two /56s inside one /48 share a block.
- Adjacent IPv4 /24s and different /48s are separate buckets.
- `email` wins over `username`.
- A non-string email (`42`), an empty body and a missing body all fall back to `anon:<block>`.
- A blank email (`'  '`) still wins over `username`, so it names nobody and falls back to `anon:<block>`.

## Relationships
`crypto.cases.yaml` and `normalize-email.cases.yaml` sit in the same `shared/cases/` directory. The identity cases depend conceptually on both. The HMAC pseudonymisation under a purpose and root is the crypto concern. The lowercase and trim normalisation of the submitted address is the email-normalisation concern. This file only records the combined outcome, such as the identical key produced by several differently written spellings of the same address. The content shows no explicit imports or references between the files.

## Notes
- The three identity cases that share one expected digest (`c889538b…e326`) show that normalisation, `username` handling and `email` precedence all converge on the same pseudonym.
- The `root` value is deliberately public and must not be used in production.
- The `ip` is omitted only in the "no address" block case and the "missing body" identity case omits `body`. Implementations must handle both absences.
