---
source: tests/cross-cutting/rate-limit-keys-conformance.test.ts
source_sha256: add71fa19bc58a5d16770cf06b3a55ebba4de85581cd6b862be8d165bd168a1e
context_sha256: ab0f00cc2cce80220ce590f100065dc6df286002dd8c98d16da5592ca42b4616
generated_at: 2026-12-14T12:59:55.531523+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/rate-limit-keys-conformance.test.ts

## Purpose
A conformance test that runs the shared case file `shared/cases/rate-limit-keys.cases.yaml` against this codebase's rate-limit key functions. The PHP twin implementation must answer the same cases identically, so the two implementations produce matching rate-limit keys.

## Key elements
- `keyCase`: a zod discriminated union on `kind`, built on `caseBase`. It defines three case shapes:
  - `address`: has `ip` and the expected `key`.
  - `block`: has an optional `ip` and the expected `key`.
  - `identity`: has `root`, `ip`, an optional `body` record, and the expected `key`.
- `describeCases('rate-limit-keys', keyCase, ...)`: registers one test per YAML case. The callback switches on `kind`:
  - `address`: checks `ipKeyGenerator(ip)` from `express-rate-limit` against `key`. This is the library's default key for "address" budgets, with its IPv6 /56 mask.
  - `block`: checks `addressBlockOf(...)` against `key`, using a stubbed `Request` that has only `ip`.
  - `identity`: sets `NODE_PSEUDONYM_KEY` to `root` with `setEnvironment`. It then checks `identityOf(...)` against `key`, using a stubbed `Request` with `ip` and `body`.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: supplies `addressBlockOf` and `identityOf`, the functions under test.
- `tests/support/cases.ts`: supplies `caseBase` and `describeCases`, which load and iterate the YAML cases.
- `tests/support/environment.ts`: supplies `setEnvironment`, used to set the pseudonym key for identity cases.
- `tests/support/stub.ts`: supplies `asStub`, which builds partial `Request` objects.

## Notes
- The `address` case does not test project code. It pins the third-party `ipKeyGenerator` output so it stays aligned with the PHP implementation.
- Only `identity` cases depend on the `NODE_PSEUDONYM_KEY` environment value, and each such case sets it itself.
