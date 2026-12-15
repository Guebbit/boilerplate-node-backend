---
source: src/modules/api-keys/authorization.yaml
source_sha256: 018ea5191b35064344e35ad51f5bbe58ff1762cf38158fcdf6a0c0933fc49c0e
context_sha256: f7706e004d3fac3e0e7f750c8875b28780e72e6035a3e9bee11cd44ab354c1a4
generated_at: 2026-12-14T11:44:46.153286+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `api-keys` module. It defines which actions can be performed on the `ApiKey` subject (machine-to-machine credentials) and groups those rules into named sets, so permissions can be assigned in bundles.

## Key elements
- **`rules`**: three tenant-scoped rules on subject `ApiKey`:
  - `read:ApiKey`: lists the tenant's credentials and never returns a key's secret. Has `credential: false`.
  - `create:ApiKey`: mints a credential. Its description says it carries its own floor on top of this key: a credential can never hold a permission the minter lacks. It sets `stepUp: critical`. A comment explains why: a minted credential outlives the session that made it, so a stolen access token that could mint one would turn short-lived access into a long-lived key.
  - `delete:ApiKey`: revokes a credential. The revocation is soft and immediate, and the row stays readable. Has `credential: false`.
- **`sets`**: two named permission sets, both in module `api-keys`:
  - `ApiKeyDisplay`: contains `read:ApiKey`.
  - `ApiKeyManagement`: contains `create:ApiKey` and `delete:ApiKey`.

## Relationships
- `src/modules/api-keys/authorization-roles.yaml` is a sibling file in the same module. Roles there would presumably reference the sets or rules defined here. This file's content does not show the link.
- `src/modules/account/openapi.yaml` is a graph neighbor. This file shows no direct reference to it.

## Notes
- `credential: false` appears on `read` and `delete` but not on `create`. Going by the field name, it appears to stop API-key credentials from holding these permissions. This is inferred from the name and is not documented in the file.
- Only `create` sets `stepUp: critical`. Neither `read` nor `delete` requires step-up.
- `ApiKeyManagement` does not include `read:ApiKey`, so it needs `ApiKeyDisplay` to be paired with it to list keys.
