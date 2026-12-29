---
source: src/modules/account/openapi.root.yaml
source_sha256: 4e87bf67162e28e2ec704e30c0e07c4fc5b360e4aa5f41b50dd34ff5f549a97f
context_sha256: 659cc48641da87ab988fd42296ceaaec034a9aa0b1b3fe41af9c03fb203515d9
generated_at: 2026-12-29T06:20:18.136003+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/openapi.root.yaml

## Purpose
An OpenAPI fragment (not a standalone document) that holds what the `account` module adds to the root API contract. It extends two root schemas: `Config` (`GET /config`) and `AccountView` (`GET /account`). The bundler merges it into the root, and it is removed together with the module.

## Key elements
- `x-extends`: maps root schemas to the extension schemas merged into them: `Config` gets `ConfigAccount`, and `AccountView` gets `AccountViewActivity`.
- `ConfigAccount`: adds three required properties to `Config`.
  - `session`: a `$ref` to `SessionConfig` in `openapi.yaml`.
  - `oauthProviders`: an array of registry names the deployment holds OAuth credentials for, such as `["google", "github"]`. It is empty when none are configured.
  - `termsVersion`: a string naming which text of the Terms is in force (`1` by default).
- `AccountViewActivity`: adds the following to `AccountView`.
  - `activity` (required): a `$ref` to `SessionActivity` in `openapi.yaml`.
  - `unverifiedLockAt` (optional, `date-time`): the earliest moment an unconfirmed account can be locked. It is absent when no date is set or the moment has passed.

## Relationships
- `src/modules/account/openapi.yaml`: the module's own contract. This fragment `$ref`s its `SessionConfig` and `SessionActivity` schemas.
- The header comment says the bundler merges this file into the root through `x-properties-from`, implemented in `scripts/contracts/openapi-extensions.ts`.

## Notes
- `unverifiedLockAt` is deliberately on `AccountView` and not on `Account`. The sign-up answer is an `Account`, and a refused address must get the same answer as an accepted one.
- `termsVersion` is described as mirroring the version an account stores beside its acceptance date (`User.termsVersion`).
