---
source: shared/scenarios/personas.root.yaml
source_sha256: fe3ed7f29960899b4470a22ee20c6dc802e57e078bc27cb4beb27c70fa720073
context_sha256: 02623062f1c73cce9eb127454c824e93102b921818727553ff8397945b6660e8
generated_at: 2026-12-14T07:34:54.634154+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/scenarios/personas.root.yaml

## Purpose
Defines the demo login accounts: who each persona is, which roles it holds, and what state it starts in. This file holds the root (base) set of personas. Additional personas from other modules are merged with it by `npm run regenerate` into `shared/scenarios/personas.generated.yaml`. Ids, images, address books and filler customers stay in `scenarios/` code.

## Key elements
- `staffTotpSecret`: one Base32 (160-bit) secret shared by every authenticator-armed account.
- `accounts`: a map keyed by persona name. Each entry has `email`, `username`, `defaultPassword`, `memberships`, and `state`.
- `memberships`: a list of `{ scope, role }` entries. Scope is `tenant` or `platform`. Roles must exist in `shared/rules/authorization-roles.generated.yaml`. An empty list means no granted role.
- `state` flags:
  - `verified`: the address is proved, so there is no verify-your-email nag.
  - `active`: `false` means an admin disabled the account and every login is refused.
  - `twoFactor`: email 2FA is armed, with five known single-use backup codes.
  - `authenticator`: an authenticator app is armed with `staffTotpSecret`.
  - `pendingEmail`: an unconfirmed address change, or `null`.
  - `analyticsConsent`: opted in to analytics.
- Personas:
  - `admin` (root@root.it): tenant `admin` plus platform `operator`.
  - `user` (customer): no memberships, analytics consent on.
  - `editor`, `moderator`, `manager`, `support`: one tenant role each, authenticator armed.
  - `operator`: platform `operator` only, with no tenant membership.
  - `unverified`: `verified: false`.
  - `twoFactor`: email 2FA on.
  - `pendingEmail`: pending change to `pending-new-address@example.com`.
  - `banned`: `active: false`.
  - `secondUser`: a plain second customer.

## Relationships
- `shared/scenarios/personas.generated.yaml` is the merged output. `npm run regenerate` combines this file with the personas of other modules to produce it, so edits belong here (or in the contributing module's own personas), not in the generated file.

## Notes
- Passwords are public on purpose. They only reach demo data and generated API client collections, never a deployed database. `NODE_SEED_<NAME>_PASSWORD` overrides the password per account.
- The header says the paired frontend's browser suite reads logins from the scenario description (`GET /__test/scenario`) rather than keeping its own copy.
- A customer holds no role. Its standing is computed from `verified` and is never granted.
- A staff role grants nothing without an armed authenticator, which is why the staff personas set `authenticator: true`.
- The `user` persona is the account the cart analytics journey logs in as, so its `analyticsConsent: true` matters.
- The `admin` persona has two memberships because it plays two jobs: tenant owner and installation operator.
