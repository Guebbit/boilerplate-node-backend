---
source: shared/cases/rate-limit-keys.cases.yaml
source_sha256: 21eb2f7d8d1c547cd71ef4c2f1bcccc8e68e7bc23bd4a3ef946c183e864ffa17
context_sha256: 5170b9b7b6a4fcfce8d686aeb57a409a9c7a8908e9fcd4328541ece714481d18
generated_at: 2026-12-14T07:29:27.408997+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/rate-limit-keys.cases.yaml

## Purpose
A shared, data-only table of test cases describing how a request is bucketed by a rate-limit budget. Each case gives an input (IP, optionally a request body and a root secret) and the expected bucket key. Because it is plain YAML, it can be consumed by any implementation or test runner that needs to agree on the same keying rules.

## Key elements
The file has a single top-level `cases:` list. Each entry has a `name`, a `kind`, inputs, and an expected `key`. There are three kinds:

- **`address`**: the plain address key.
  - IPv4 is used as is.
  - IPv6 is masked to its `/56`, the express-rate-limit default.
  - An IPv4-mapped IPv6 address is unwrapped to IPv4 first.
- **`block`**: the wider block key.
  - IPv4 is masked to `/24` and IPv6 to `/48`.
  - Mapped addresses are unwrapped first, including the hex spelling (`::ffff:cb00:7105`).
  - A request with no `ip` gets the key `unknown`.
- **`identity`**: a budget keyed on a submitted email.
  - The key is the keyed HMAC of the normalised address under the `rate-limit` purpose. The cases show a 64-hex-character digest.
  - If no usable email is found, the key is `anon:<block>`.
  - Inputs are `root` (the pseudonym root, test-only and public), `ip`, and `body`.

Coverage in the cases:
- `/56` and `/48` grouping, including both ends of a `/56` range, adjacent `/24` blocks, and different `/48`s.
- Email normalisation: lowercase and trim.
- `username` is treated like `email`.
- `email` wins over `username`.
- Fallback to `anon:<block>` when the body is empty, `{}`, or missing, or when the email is non-string (`42`).
- A blank email still wins over `username` and names nobody, so it falls back to `anon:` and does not use the username.

## Relationships
- `shared/cases/crypto.cases.yaml` and `shared/cases/normalize-email.cases.yaml` are sibling case files in the same directory. The identity cases presumably depend on the HMAC and email-normalisation behaviour those files cover. The expected digest is identical across the mixed-case email, the mixed-case username, and the lowercase email cases, which fits that.
- `scripts/audit/rate-limit-keys/SKILL.md` is a neighbouring audit skill for rate-limit keys. It is linked through the dependency graph, but the file content shows no direct interaction.

## Notes
- The `root` value (`shared-cases-root-secret-do-not-use-in-production-0001`) is a public test fixture. It must not be used in production.
- The `identity` digests are fixed expected outputs that depend on that root. Changing the root, purpose or normalisation will change them.
- In `address` and `block` cases, an omitted `ip` is meaningful. It is the "no address" case (`unknown`).
- In `identity` cases, an omitted `body` is the "missing body" case.
