---
source: tests/cross-cutting/cookie-inventory.test.ts
generated_at: 2026-12-14T08:28:44.045282+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/cookie-inventory.test.ts

## Purpose
A cross-cutting test that checks the generated cookie inventory (`shared/rules/cookies.generated.yaml`, consumed through `@infrastructure/http/cookies.generated`) agrees with the places that must match it. Currently it covers one check: the session cookie name must equal the `cookieAuth` security scheme name in the OpenAPI contract.

## Key elements
- `RootContract` (interface): the minimal shape of the parsed root contract this test reads, namely `components.securitySchemes.cookieAuth.name`.
- `describe('the cookie inventory')` with a single test: reads and parses `shared/contracts/openapi.root.yaml` with `yaml`, then asserts `cookieData.session.name` equals `contract.components.securitySchemes.cookieAuth.name`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported via the `@tests/paths` alias), used to locate `shared/contracts/openapi.root.yaml` on disk.

## Notes
- The file header comment mentions `cookies.generated.yaml` as the inventory source, but the test imports the generated TypeScript module (`cookieData`) rather than reading the YAML directly.
- The contract is read from the filesystem at test time, so the test depends on the repo layout under `REPO_ROOT`.
- `describe`, `it` and `expect` are used as globals, with no import.
