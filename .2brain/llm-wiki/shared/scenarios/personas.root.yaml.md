---
source: shared/scenarios/personas.root.yaml
source_sha256: fe3ed7f29960899b4470a22ee20c6dc802e57e078bc27cb4beb27c70fa720073
context_sha256: 02623062f1c73cce9eb127454c824e93102b921818727553ff8397945b6660e8
generated_at: 2026-12-14T10:24:56.031063+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/scenarios/personas.root.yaml

## Purpose
Declares the root set of demo login accounts: who each persona is, which roles it holds, and what state it starts in. Modules can add their own accounts from their own folders, and `npm run regenerate` merges them into `shared/scenarios/personas.generated.yaml`. Passwords are public on purpose, since they only reach demo data and generated API client collections, never a deployed database.

## Key elements
- `staffTotpSecret`: a single Base32 (160-bit) secret shared by every authenticator-armed account.
- `accounts`: map of persona key to `email`, `username`, `defaultPassword`, `memberships`, and `state`.
  - `admin` (`root@root.it`): tenant `admin` plus platform `operator`. Authenticator armed.
  - `user` (`customer@example.com`): no memberships, `analyticsConsent: true`. The cart analytics journey logs in as this account.
  - `editor`, `moderator`, `manager`, `support`: one tenant role each, authenticator armed.
  - `operator`: platform `operator` only, with no tenant membership. Authenticator armed.
  - `unverified`: `verified: false`.
  - `twoFactor`: email 2FA armed.
  - `pendingEmail`: has an unconfirmed move to `pending-new-address@example.com`.
  - `banned`: `active: false`, so every login is refused.
  - `secondUser`: a plain verified customer.
- `memberships`: list of `{ scope, role }`, with scope `tenant` or `platform`. Roles come from `shared/rules/authorization-roles.generated.yaml`.
- `state` flags:
  - `verified`: the address is proven.
  - `active`: `false` means an admin switched the account off.
  - `twoFactor`: email 2FA is armed, with five known single-use backup codes.
  - `authenticator`: an authenticator app is armed with `staffTotpSecret`.
  - `pendingEmail`: an unconfirmed new address, or `null`.
  - `analyticsConsent`: opted in to analytics.

## Relationships
- `shared/scenarios/personas.generated.yaml` is the merged output. `npm run regenerate` combines this file with module-contributed account definitions to produce it.
- Per the header comments, the paired frontend's browser suite reads logins from the scenario description (`GET /__test/scenario`) and keeps no copy.

## Notes
- Edit this source file or a module's own account definitions, not the generated file.
- Ids, images, address books and filler customers are not here. They stay in `scenarios/` code.
- `NODE_SEED_<NAME>_PASSWORD` overrides an account's password.
- A customer holds no role membership. The customer role is computed from `verified`, never granted.
- A staff role grants nothing without an armed authenticator, which is why the staff accounts have `authenticator: true`.
- The five single-use backup codes for `twoFactor` accounts are defined elsewhere, not in this file.
