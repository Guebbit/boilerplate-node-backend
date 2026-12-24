---
source: shared/scenarios/personas.generated.yaml
source_sha256: 2064a3259a9f438dcfa5482e6b3ae36a033fe78bd847b35a84faa7464b71af24
context_sha256: d02df711f5460b398885d7272ba1e16895c58a02d9b3d3c61b3fd0b26b86c7c5
generated_at: 2026-12-24T23:29:01.855241+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/scenarios/personas.generated.yaml

## Purpose
Generated catalogue of demo login accounts: who each persona is, which roles it holds, and what state it starts in. It is built by `npm run regenerate` from `shared/scenarios/personas.root.yaml` plus a per-module persona file, so it must not be edited by hand. Passwords are public on purpose, because they only reach demo data and generated API client collections, never a deployed database.

## Key elements
- `staffTotpSecret`: a single Base32 (160-bit) secret shared by every authenticator-armed account.
- `accounts`: map keyed by persona name. Each entry has `email`, `username`, `defaultPassword`, `memberships` and `state`.
  - `admin` (root@root.it): tenant `admin` plus platform `operator`, with an authenticator.
  - `user` (customer@example.com): no memberships, `analyticsConsent: true`. The cart analytics journey logs in as this account.
  - `editor`, `moderator`, `manager`, `support`: one tenant-scoped role each, with an authenticator.
  - `operator`: platform `operator` only, with no tenant membership, so it holds none of a tenant's keys.
  - `unverified`: `verified: false`.
  - `twoFactor`: email 2FA armed, with five known single-use backup codes.
  - `pendingEmail`: has an unconfirmed move to `pending-new-address@example.com`.
  - `banned`: `active: false`, so every login is refused.
  - `secondUser`: a plain second customer.
- `memberships`: a list of `{ scope: tenant|platform, role }` entries. An empty list means a customer.
- `state` flags: `verified`, `active`, `twoFactor`, `authenticator`, `pendingEmail` and `analyticsConsent`. The header comment defines each one.

## Relationships
- `shared/rules/authorization-roles.generated.yaml`: every membership `role` (`admin`, `operator`, `editor`, `moderator`, `manager`, `support`) must name a role defined there. A customer holds no role, because that status is computed from `verified` and never granted.

## Notes
- Per the header, the paired frontend's browser suite reads logins from the scenario description (`GET /__test/scenario`) and keeps no copy.
- Ids, images, address books and filler customers are not here. They stay in `scenarios/` code.
- `NODE_SEED_<NAME>_PASSWORD` overrides an account's password.
- A staff role grants nothing without an armed authenticator (`staffTotpSecret`).
- The `state` blocks are written as flow-style maps. Keep the generated formatting and change the source files instead.
