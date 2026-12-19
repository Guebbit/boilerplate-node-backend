---
source: tests/cross-cutting/cookie-inventory.test.ts
source_sha256: 70e2f164219d92d634335bc5663588e39c95f980be066856c0ac34f0558ec35c
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-19T04:42:09.767163+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/cookie-inventory.test.ts

## Purpose
A cross-cutting test that checks the generated cookie inventory (derived from `shared/rules/cookies.generated.yaml`) against the places that must agree with it. At present it checks one thing: the session cookie's name must match the `cookieAuth` security scheme name in the OpenAPI contract.

## Key elements
- `RootContract` (interface): the minimal shape of the root contract that the test reads, which is `components.securitySchemes.cookieAuth.name`.
- `describe('the cookie inventory')` with one test, "names the session cookie as the contract's cookieAuth does":
  - Reads and parses `shared/contracts/openapi.root.yaml` with `yaml`'s `parse`.
  - Asserts that `cookieData.session.name` (from `@infrastructure/http/cookies.generated`) equals `contract.components.securitySchemes.cookieAuth.name`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported through the `@tests/paths` alias). The test uses it to locate the contract file on disk.

## Notes
- The test uses the global `describe`, `it` and `expect`, with no imports for them. It relies on the test runner providing these globals.
- The header comment mentions `shared/rules/cookies.generated.yaml` as the source. The test itself reads only the generated TypeScript module (`cookieData`) and the OpenAPI root YAML.
