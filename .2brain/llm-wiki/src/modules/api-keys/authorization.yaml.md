---
source: src/modules/api-keys/authorization.yaml
source_sha256: 018ea5191b35064344e35ad51f5bbe58ff1762cf38158fcdf6a0c0933fc49c0e
context_sha256: 86235d89f98f52e1a2606509892b16e469e55d063ed56608c1e0fe39d5881427
generated_at: 2026-12-25T00:14:46.005807+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `api-keys` module. Each rule is a permission, defined as an action on the `ApiKey` subject. The sets bundle those rules into named groups for display and management of machine-to-machine credentials.

## Key elements
- **`rules`** has three entries. All use `subject: ApiKey`, `module: api-keys` and `scope: tenant`.
  - `read:ApiKey` lists the tenant's credentials. It never returns a key's secret. It sets `credential: false`.
  - `create:ApiKey` mints a credential. Its description says it "carries its own floor", so a credential can never hold a permission the minter lacks. It sets `stepUp: critical`. A comment explains that a minted credential outlives the session that made it, so a stolen access token that could mint one would gain long-lived access.
  - `delete:ApiKey` revokes a credential. The revoke is soft and immediate, and the row stays readable. It sets `credential: false`.
- **`sets`** has two entries. Both use `module: api-keys`.
  - `ApiKeyDisplay` contains `read:ApiKey`.
  - `ApiKeyManagement` contains `create:ApiKey` and `delete:ApiKey`.

## Relationships
- `src/modules/api-keys/authorization-roles.yaml` is a sibling file in the same module. This file does not reference it. The sets defined here (`ApiKeyDisplay`, `ApiKeyManagement`) are the units that a roles file would plausibly reference.

## Notes
- `credential: false` appears on `read` and `delete` but not on `create`. The file does not define the field. Its exact semantics are not visible here, though it may control whether a rule can be granted to credentials (API keys).
- `stepUp: critical` appears only on `create`. It marks that action as requiring elevated re-authentication. The comment cites GitHub's sudo mode as a comparison.
- Rules in `sets` are referenced as `action:Subject` strings, for example `read:ApiKey`.
