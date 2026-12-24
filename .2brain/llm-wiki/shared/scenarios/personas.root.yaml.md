---
source: shared/scenarios/personas.root.yaml
source_sha256: fe3ed7f29960899b4470a22ee20c6dc802e57e078bc27cb4beb27c70fa720073
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:29:13.992819+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/scenarios/personas.root.yaml

## Purpose
Declares the demo login accounts: who they are, which roles they hold, and what state they start in. This is the root set. Modules add their own accounts from a persona file in their own folder, and `npm run regenerate` merges everything into a generated personas file under `shared/scenarios/`. Ids, images, address books and filler customers are not here. They stay in `scenarios/` code.

## Key elements
- `staffTotpSecret`: a single Base32 (160-bit) secret shared by every account with `authenticator: true`.
- `accounts`: a map keyed by persona name. Each entry has `email`, `username`, `defaultPassword`, `memberships` and `state`.
  - `admin` (`root`): tenant `admin` plus platform `operator`. It has an authenticator.
  - `user` (`customer`): no memberships. It has `analyticsConsent: true`, and the cart analytics journey logs in as this account.
  - `editor`, `moderator`, `manager`, `support`: each has one tenant-scope role matching its name, with an authenticator armed.
  - `operator`: platform `operator` only, with no tenant membership. It has an authenticator.
  - `unverified`: `verified: false`.
  - `twoFactor`: email 2FA armed (`twoFactor: true`).
  - `pendingEmail`: has a pending email change to `pending-new-address@example.com`.
  - `banned`: `active: false`, so every login is refused.
  - `secondUser`: a plain verified customer with no special state.
- `memberships`: a list of `{ scope: tenant | platform, role }`. The header comment says the role names come from a generated authorization-roles rules file.
- `state` flags: `verified`, `active`, `twoFactor`, `authenticator`, `pendingEmail`, `analyticsConsent`. The header comment defines each one.

## Relationships
No graph neighbors. The header comments only mention outside consumers and sources:
- The merged output is written by `npm run regenerate`.
- Membership role names come from a generated authorization-roles rules file.
- The paired frontend's browser suite reads logins from the scenario description (`GET /__test/scenario`), so it keeps no copy of them.

## Notes
- Passwords are public on purpose. They only reach demo data and generated API client collections, never a deployed database. `NODE_SEED_<NAME>_PASSWORD` overrides a password per account.
- A customer holds no role. Customer status is computed from `verified`, never granted.
- `twoFactor` means email 2FA with five known single-use backup codes. `authenticator` means an authenticator app armed with `staffTotpSecret`. A staff role grants nothing without one.
- Edit this file, or a module's persona file, and then run `npm run regenerate`. Don't edit the generated output.
