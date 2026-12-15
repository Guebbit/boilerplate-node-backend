---
source: src/modules/account/openapi.root.yaml
source_sha256: b7ff948a1af4b2d90e8f5caa6b80d51393d5956eb7d12d195c61630281640368
context_sha256: 2a88736e3f167c159c4f844ecb84b950245555befd2e88bf24e18c9e7663c3bc
generated_at: 2026-12-14T11:16:26.319179+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/openapi.root.yaml

## Purpose
An OpenAPI fragment (not a standalone document) holding what the `account` module adds to the root contract. It contributes the session, OAuth providers and Terms version to `Config` (`GET /config`), and the session activity to `AccountView` (`GET /account`). The bundler merges it into the root contract. Keeping it in the module means it leaves with the module when the module is removed.

## Key elements
- `x-extends`: tells the bundler to add `ConfigAccount` to `Config` and `AccountViewActivity` to `AccountView`.
- `components.schemas.ConfigAccount`: required properties `session`, `oauthProviders`, `termsVersion`.
  - `session`: `$ref` to `SessionConfig` in `./openapi.yaml`.
  - `oauthProviders`: array of strings. These are the registry names the deployment holds OAuth credentials for, such as `["google", "github"]`. It is empty when none are configured.
  - `termsVersion`: string naming which text of the Terms is in force (`1` by default). An account stores the version it accepted next to the date, as `User.termsVersion`.
- `components.schemas.AccountViewActivity`: requires `activity`, a `$ref` to `SessionActivity` in `./openapi.yaml`.

## Relationships
- `shared/contracts/openapi.root.yaml`: the root contract this fragment extends. `Config` and `AccountView` are the targets of `x-extends`, and the bundler merges the fragment into that root.

## Notes
- Because it is a fragment, it is not meant to be validated or used alone. Its extension keys are resolved only at bundle time.
- The `$ref` paths are relative to this module's directory, not the root contract's.
- The header comment names `x-properties-from` as the merge mechanism, but the file itself uses `x-extends`.
