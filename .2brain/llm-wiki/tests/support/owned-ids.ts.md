---
source: tests/support/owned-ids.ts
source_sha256: 0169815f7b48444024fe70aa5268ca544ed3befb8ab5fae19e600818d4f4d605
context_sha256: 42a8c47ae48c2290812e44c74d6818bcc2443ae5e867c885493592fcf7ef7721
generated_at: 2026-12-29T06:44:11.691352+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/owned-ids.ts

## Purpose
Classifies every id a customer can put in a request (path, body, query, list) so the ownership sweep can hold each one to a single claim: another customer's id must answer exactly like an id that does not exist. The classification is done by hand. The completeness check derives the ids from the mounted routes and `openapi.yaml`, and it fails if an id is in no list or a list entry is no longer derived. The file has no module imports, so a tier without the shop can carry it too.

## Key elements
- `OwnedId` — `{ key, module }`. `key` is the route and field in one of these shapes:
  - `METHOD /path/:param` for a path id.
  - `METHOD /path#field` for a body or query id, with `[]` marking an array.
  - `METHOD /path` for a list.
  
  `module` is the folder under `src/modules/` that mounts the route.
- `of(module, keys)` — a private helper that builds `OwnedId[]` for one module.
- `NOT_AN_OWNED_ID` — ids that name no owned row, such as a method or provider name. Currently only the `account` 2FA, reauth and OAuth-link `:method`/`:provider` routes.
- `NOT_AN_ID_BY_NAME` — `*Id` request properties that are not typed `Id`. A tripwire fails on any other. Currently empty.
- `OWNED_PATH` — path ids where a foreign row must answer 404. It holds `account` sessions and `personal-tokens` `:id` routes.
- `OWNED_BODY` — body ids where a foreign row must answer like a missing one, with the documented status. Currently empty.
- `OWNED_FILTER` — list filters where a foreign id narrows the list to an empty page. Currently empty.
- `NotAList` and `NOT_A_LIST` — customer reads with no path id whose answer is not a list of someone's rows. Each entry carries a `reason`. They cover `GET /account`, `/account/reauth`, `/account/2fa` and `/account/export`, and `GET /account/personal-tokens/options`.
- `OWNED_LIST` — lists of the caller's rows. Seed A twice and B once, read as A, and none of B's markers may appear. It holds `account` sessions and OAuth links, `audit-logs` consultations, and the `personal-tokens` list.
- `OWNED_EXPORT` — `GET /account/export/file`. It is swept once for all modules by the cross-cutting export isolation test, not per module.
- `OWNED_WRITE` — writes with no path id that act on "all of mine". It holds `DELETE /account/sessions`. These are not derived, so the sweeps only check that each entry is still mounted.
- `FAMILIES` — groups `NOT_AN_OWNED_ID`, `OWNED_PATH`, `OWNED_BODY` and `OWNED_FILTER`, for the completeness check.
- `LIST_FAMILIES` — groups `NOT_A_LIST`, `OWNED_LIST` and `OWNED_EXPORT`, for the list completeness check.

## Relationships
- `tests/contract/ownership-contract.test.ts` is the sweep that consumes these lists. The module doc names it as the test that holds each `OWNED_*` entry to the claim above. It also runs the completeness check against `FAMILIES` and `LIST_FAMILIES`.

## Notes
- The `module` field lets a checkout without that module drop the entry instead of failing the check.
- The list sweep is the counterpart of the id swap. A list has no id to swap, so the claim is that none of another customer's rows appear. The doc compares this to MongoDB's equivalent of Postgres row-level security, checked from outside.
- Rows belonging to staff and API keys are out of scope. A module copied from `notes` inherits a staff-only rule that no sweep covers.
- A new list must be added to `OWNED_LIST` with a case, or to `NOT_A_LIST` with a reason.
