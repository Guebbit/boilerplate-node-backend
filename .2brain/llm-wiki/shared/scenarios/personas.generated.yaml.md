---
source: shared/scenarios/personas.generated.yaml
source_sha256: 2064a3259a9f438dcfa5482e6b3ae36a033fe78bd847b35a84faa7464b71af24
context_sha256: 1594f0ec26796d781491cb4be3e52828a91e519901799e91e4b2548b4c2b3bee
generated_at: 2026-12-14T07:34:41.508370+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/scenarios/personas.generated.yaml

## Purpose
Generated list of demo login accounts: who they are, which roles they hold, and what state they start in. It is built by `npm run regenerate` from `shared/scenarios/personas.root.yaml` plus each module's persona file, and must not be edited by hand. Passwords are public on purpose, since they only reach demo data and generated API client collections, never a deployed database.

## Key elements
- `staffTotpSecret`: a single Base32 (160-bit) secret shared by every account with an authenticator armed.
- `accounts`: a map keyed by persona name. Each entry has `email`, `username`, `defaultPassword`, `memberships`, and `state`.
  - `admin` (root@root.it): tenant `admin` plus platform `operator`, authenticator armed.
  - `user` (customer@example.com): no memberships and opted in to analytics. The cart analytics journey logs in as this account.
  - `editor`, `moderator`, `manager`, `support`: each has one tenant membership of the same name and an authenticator.
  - `operator`: platform `operator` only, with no tenant membership, so it holds none of a tenant's keys.
  - `unverified`: `verified: false`.
  - `twoFactor`: email 2FA armed.
  - `pendingEmail`: has `pendingEmail: pending-new-address@example.com`.
  - `banned`: `active: false`, so every login is refused.
  - `secondUser`: a plain verified customer.
- `memberships`: a list of `{ scope: tenant|platform, role }` entries. The scopes used here are `tenant` and `platform`.
- `state` flags:
  - `verified`: proved the address, so there is no verify-your-email nag.
  - `active`: `false` means an admin switched the account off.
  - `twoFactor`: email 2FA armed, with five known single-use backup codes.
  - `authenticator`: an authenticator app armed with `staffTotpSecret`.
  - `pendingEmail`: an address it asked to move to and has not confirmed, or null.
  - `analyticsConsent`: opted in to analytics.

## Relationships
- `shared/scenarios/personas.root.yaml`: the root source this file is merged from, together with module-level persona files.
- `shared/rules/authorization-roles.generated.yaml`: every membership role (`admin`, `operator`, `editor`, `moderator`, `manager`, `support`) must name a role defined there. The `customer` role is not granted. It is computed from `verified`.
- Per the file's header comments, scenario code in `scenarios/` supplies ids, images, address books and filler customers. The paired frontend's browser suite reads logins from `GET /__test/scenario` rather than keeping its own copy.

## Notes
- Edit `personas.root.yaml` or a module's persona file, then run `npm run regenerate`. Direct edits will be overwritten.
- `NODE_SEED_<NAME>_PASSWORD` overrides an account's password.
- A staff role grants nothing without an armed authenticator, which is why every staff persona has `authenticator: true`.
- `twoFactor` and `authenticator` are separate mechanisms: email 2FA with backup codes versus an authenticator app using `staffTotpSecret`.
