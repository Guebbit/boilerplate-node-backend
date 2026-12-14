---
source: tests/cross-cutting/rate-limit-keys-conformance.test.ts
source_sha256: add71fa19bc58a5d16770cf06b3a55ebba4de85581cd6b862be8d165bd168a1e
context_sha256: ab0f00cc2cce80220ce590f100065dc6df286002dd8c98d16da5592ca42b4616
generated_at: 2026-12-14T08:31:59.572597+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/rate-limit-keys-conformance.test.ts

## Purpose
A conformance test that runs the shared case file `shared/cases/rate-limit-keys.cases.yaml` against this codebase's rate-limit key functions. The same cases must give identical answers in the PHP twin, so both implementations derive the same rate-limit keys.

## Key elements
- `keyCase`: a zod discriminated union on `kind`, built from `caseBase`. It has three variants:
  - `address`: `ip` and expected `key`.
  - `block`: optional `ip` and expected `key`.
  - `identity`: `root`, `ip`, optional `body` (a record) and expected `key`.
- `describeCases('rate-limit-keys', keyCase, ...)`: registers the cases and runs the callback once per case, switching on `kind`:
  - `address`: expects `ipKeyGenerator(one.ip)` from `express-rate-limit` to equal `key`. This is the library's default key for "address" budgets, using its IPv6 /56 mask.
  - `block`: expects `addressBlockOf(...)` on a stub `Request` with `ip` to equal `key`.
  - `identity`: sets `NODE_PSEUDONYM_KEY` to `root` with `setEnvironment`, then expects `identityOf(...)` on a stub `Request` with `ip` and `body` to equal `key`.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: provides `addressBlockOf` and `identityOf`, the functions under test.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, which load the YAML cases and generate the tests.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set the pseudonym key for identity cases.
- `tests/support/stub.ts`: provides `asStub`, used to build partial `Request` objects.

## Notes
- The `address` kind does not test project code. It pins the `express-rate-limit` library's default key behavior so that it matches the PHP twin.
- Requests are partial stubs that carry only `ip` (and `body` for identity cases), so the key functions are expected to read only those fields.
- Imports use the aliases `@infrastructure/...` and `@tests/...`.
