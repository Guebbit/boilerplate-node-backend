---
source: shared/scenarios/personas.generated.yaml
source_sha256: 2064a3259a9f438dcfa5482e6b3ae36a033fe78bd847b35a84faa7464b71af24
context_sha256: 1594f0ec26796d781491cb4be3e52828a91e519901799e91e4b2548b4c2b3bee
generated_at: 2026-12-14T10:24:43.008416+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/scenarios/personas.generated.yaml

## Purpose
Generated list of demo login accounts: who each persona is, what roles it holds, and what state it starts in. It is produced by `npm run regenerate` from `shared/scenarios/personas.root.yaml` plus every module's persona file, and must not be edited by hand. Passwords are public on purpose, because they only reach demo data and generated API client collections, never a deployed database. `NODE_SEED_<NAME>_PASSWORD` overrides a password per account.

## Key elements
- `staffTotpSecret`: one Base32 (160-bit) secret shared by every account with an authenticator armed.
- `accounts`: map keyed by persona name. Each entry has `email`, `username`, `defaultPassword`, `memberships` and `state`.
  - `admin` (root@root.it): tenant `admin` and platform `operator` memberships. It has an authenticator.
  - `user` (customer@example.com): no memberships. It is opted in to analytics, and the cart analytics journey logs in as this account.
  - `editor`, `moderator`, `manager`, `support`: one tenant membership each, with the role matching the name. All have an authenticator.
  - `operator`: platform `operator` membership only, with no tenant membership. It has an authenticator.
  - `unverified`: `verified: false`.
  - `twoFactor`: email 2FA armed, with known single-use backup codes (five per the header comment).
  - `pendingEmail`: has an unconfirmed move to `pending-new-address@example.com`.
  - `banned`: `active: false`, so every login is refused.
  - `secondUser`: plain verified customer with no special state.
- `state` flags:
  - `verified`: the address is proved, so there is no verify-your-email nag.
  - `active`: `false` means an admin switched the account off.
  - `twoFactor`: email 2FA is armed.
  - `authenticator`: an authenticator app is armed with `staffTotpSecret`.
  - `pendingEmail`: the unconfirmed new address, or null.
  - `analyticsConsent`: opted in to analytics, since the consent gate is opt-in.

## Relationships
- `shared/scenarios/personas.root.yaml`: a source for this file. The regenerate step merges it with the modules' persona files.
- `shared/rules/authorization-roles.generated.yaml`: every `memberships[].role` (`admin`, `operator`, `editor`, `moderator`, `manager`, `support`) names a role defined there. Scopes used are `tenant` and `platform`.
- Per the header, the paired frontend's browser suite reads each login from the scenario description (`GET /__test/scenario`) rather than keeping its own copy.

## Notes
- Edit a source file and regenerate. Direct edits will be overwritten.
- Ids, images, address books and filler customers are not here. They stay in `scenarios/` code.
- A customer holds no membership. That status is computed from `verified` and never granted.
- A staff role grants nothing without an authenticator, which is why every staff persona has `authenticator: true`.
- Account keys are camelCase (`twoFactor`, `secondUser`), while the matching usernames and emails are kebab-case (`two-factor`, `second-user`).
