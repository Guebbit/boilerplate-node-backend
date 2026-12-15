---
source: shared/cases/rate-limit-keys.cases.yaml
source_sha256: 21eb2f7d8d1c547cd71ef4c2f1bcccc8e68e7bc23bd4a3ef946c183e864ffa17
context_sha256: 8443cfb4bd6927ff7894dcf12bff99f6b990f4fc5e74d9be83c51c49d81f15fc
generated_at: 2026-12-14T10:19:08.882540+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/rate-limit-keys.cases.yaml

## Purpose
A shared, data-driven table of test cases describing how a request is bucketed by a rate-limit budget. Each case gives an input (IP, optional body, optional root secret) and the expected key, so any implementation of the rate-limit keying can be checked against the same expectations.

## Key elements
The file has a single top-level `cases:` list. Each entry has a `name`, a `kind`, inputs, and the expected `key`. There are three kinds:

- **`address`**: the plain address key.
  - IPv4 is used as is.
  - IPv6 is masked to its `/56`, which is the express-rate-limit default.
  - An IPv4-mapped IPv6 address is unwrapped to IPv4 first.
  - Example: `2001:db8:1:2::1` gives `2001:db8:1::/56`.
- **`block`**: the wider block key.
  - IPv4 is bucketed into its `/24`, and IPv6 into its `/48`.
  - Mapped addresses are unwrapped first, including the hex spelling `::ffff:cb00:7105`.
  - A request with no `ip` gets the key `unknown`.
- **`identity`**: a budget keyed on a submitted email.
  - The key is the keyed HMAC of the normalised address under the `rate-limit` purpose, shown as a 64-hex-digit string. Otherwise it is `anon:<block>`.
  - Inputs are `root`, `ip` and `body`. `root` is the pseudonym root, which is test-only and public: `shared-cases-root-secret-do-not-use-in-production-0001`.

Identity cases cover the following:
- The email is trimmed and lowercased (`'  Ada@Example.com '`).
- `username` is keyed like an email.
- `email` wins over `username`.
- An empty body, a non-string email, or a missing body falls back to `anon:<block>`.
- A blank email wins over `username`, so it names nobody and does not fall through.

## Relationships
- `shared/rules/rate-limits.yaml` is the neighbouring rate-limit rules file. This file covers only how a request maps to a bucket key.
- `shared/cases/normalize-email.cases.yaml` is a sibling case file. The identity cases here rely on email normalisation (trim and lowercase), which that file presumably covers in its own cases. The pinned HMAC outputs in this file depend on it.

## Notes
- Several cases share one HMAC value (`c889538b…e326`) on purpose. The email, the username and the email-over-username cases all normalise to `ada@example.com`.
- The `/56` and `/48` cases are paired to show nesting. Two `/56`s of one `/48` share a block but have different address keys.
- The root secret is explicitly for tests only and must not be used in production.
