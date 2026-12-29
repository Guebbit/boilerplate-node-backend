---
source: shared/scenarios/personas.root.yaml
source_sha256: fe3ed7f29960899b4470a22ee20c6dc802e57e078bc27cb4beb27c70fa720073
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:59:28.004507+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/scenarios/personas.root.yaml

## Purpose
Defines the demo login accounts: who they are, what roles they hold, and what state they start in. It is the root persona file. Modules add their own accounts from their folders (`personas.yaml`), and `npm run regenerate` merges them into `shared/scenarios/personas.generated.yaml`. Ids, images, address books and filler customers stay in `scenarios/` code.

## Key elements
- `staffTotpSecret`: one Base32 (160-bit) secret shared by every account with an authenticator app armed.
- `accounts`: map of persona key to `email`, `username`, `defaultPassword`, `memberships` and `state`. The keys are:
  - `admin`: tenant `admin` plus platform `operator`, with an authenticator.
  - `user`: customer with no memberships. It is opted in to analytics, and the cart analytics journey logs in as it.
  - `editor`, `moderator`, `manager`, `support`: one tenant-scope role each, with an authenticator.
  - `operator`: platform `operator` only, with no tenant membership, so it holds none of a tenant's keys.
  - `unverified`: `verified: false`.
  - `twoFactor`: email 2FA armed.
  - `pendingEmail`: has an unconfirmed move to `pending-new-address@example.com`.
  - `banned`: `active: false`.
  - `secondUser`: a plain second customer.
- `memberships`: list of `{ scope, role }` entries. The scopes used are `tenant` and `platform`.
- `state` flags:
  - `verified`: the address is proven, so there is no verify-your-email nag.
  - `active`: false means every login is refused.
  - `twoFactor`: email 2FA is armed, with five known single-use backup codes.
  - `authenticator`: an authenticator app is armed with `staffTotpSecret`.
  - `pendingEmail`: an unconfirmed new address, or null.
  - `analyticsConsent`: opted in to analytics. The consent gate is opt-in.

## Relationships
- Roles in `memberships` must name roles from `shared/rules/authorization-roles.generated.yaml`.
- It is merged with module-level `personas.yaml` files into `shared/scenarios/personas.generated.yaml` by `npm run regenerate`.
- The paired frontend's browser suite reads logins from the scenario description (`GET /__test/scenario`) and keeps no copy of them.
- `docs/build/demo-profile.md` links to this file.
- Account ids, images, address books and filler customers live in `scenarios/` code, not here.

## Notes
- Passwords are public on purpose. They only reach demo data and generated API client collections, never a deployed database. `NODE_SEED_<NAME>_PASSWORD` overrides a password per account.
- A customer holds no role. Customer status is computed from `verified`, never granted.
- A staff role grants nothing without an armed authenticator (`staffTotpSecret`).
- The file uses a single shared TOTP secret on purpose: a demo fixture gains nothing from seven.
