---
source: tests/cross-cutting/cookie-inventory.test.ts
source_sha256: 70e2f164219d92d634335bc5663588e39c95f980be066856c0ac34f0558ec35c
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:55:41.777741+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/cookie-inventory.test.ts

## Purpose
A cross-cutting test that checks the generated cookie inventory (`shared/rules/cookies.generated.yaml`, surfaced through `cookieData`) agrees with the places that must match it. At present the only check is that the session cookie name matches the `cookieAuth` security scheme name in the OpenAPI contract.

## Key elements
- `RootContract` (interface): the minimal shape of the root contract this test reads, `components.securitySchemes.cookieAuth.name`.
- `describe('the cookie inventory')` with one test: reads and parses `shared/contracts/openapi.root.yaml` with `yaml`'s `parse`. It asserts that `cookieData.session.name` equals the contract's `cookieAuth.name`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported through the `@tests/paths` alias). The test uses it to locate the contract file.

## Notes
- The file's header comment mentions the YAML inventory, but the test never reads that YAML directly. It compares the generated TypeScript module's `cookieData` (imported from `@infrastructure/http/cookies.generated`) against the contract.
- `describe`, `it` and `expect` are used without imports, so they are presumably test-runner globals.
- The header comment says the inventory is checked against "the places that must agree with it", but only the contract's `cookieAuth` name is covered here.
