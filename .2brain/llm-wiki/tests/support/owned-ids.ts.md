---
source: tests/support/owned-ids.ts
source_sha256: f44ef77eda8600e737f314278cac242fb7b0513f1b5424fd7035d8497bf48dcf
context_sha256: 42a8c47ae48c2290812e44c74d6818bcc2443ae5e867c885493592fcf7ef7721
generated_at: 2026-12-25T00:53:09.729793+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/owned-ids.ts

## Purpose
A hand-maintained catalogue of every id a customer can put in a request, sorted by what the id is. The ownership sweep holds each `OWNED_*` entry to one claim: another customer's id must answer exactly like an id that does not exist. The sorting is manual, but the finding is automatic. A completeness check derives every path, body and query id from the mounted routes and `openapi.yaml`. It fails if an id is in no list, or if a list entry is no longer derived.

## Key elements
- `OwnedId` is the interface for one classified id. It has `key` (the route and field) and `module` (the folder under `src/modules/` that mounts the route).
- `NotAList` extends `OwnedId` with a `reason` string.
- `of(module, keys)` is an internal helper that builds the entries for one module.
- `NOT_AN_OWNED_ID` holds ids that name no row anyone owns, such as method or provider names. It currently has `account` entries for the reauth, 2FA and OAuth link routes.
- `NOT_AN_ID_BY_NAME` lists request properties named `*Id` that are not typed `Id`. It is currently empty. A tripwire fails on any other such property.
- `OWNED_PATH` holds path ids, where another customer's row must answer 404. It currently covers account sessions and personal tokens.
- `OWNED_BODY` holds body ids. Another customer's row must answer like a missing one, with the documented status. It is currently empty.
- `OWNED_FILTER` holds list filters. A foreign id must narrow the list to an empty page. It is currently empty.
- `NOT_A_LIST` holds customer reads with no path id whose answer is not a list of someone's rows. Each entry carries a `reason`. All current entries are `account` routes, and they share one reason: the id comes from the session.
- `OWNED_LIST` holds lists of the caller's rows. Seed A twice and B once, read as A, and none of B's markers may appear. It also covers a single object, a count, or a live stream, when each is "what I am shown".
- `OWNED_EXPORT` holds the personal-data export (`GET /account/export/file`). A cross-cutting export isolation test sweeps it once for all modules.
- `OWNED_WRITE` holds writes with no path id that act on "all of mine". The sweeps only check that each entry is still mounted.
- `FAMILIES` groups the id families (`NOT_AN_OWNED_ID`, `OWNED_PATH`, `OWNED_BODY`, `OWNED_FILTER`) for the completeness check.
- `LIST_FAMILIES` groups `NOT_A_LIST`, `OWNED_LIST` and `OWNED_EXPORT` for the list completeness check.

## Relationships
`tests/contract/ownership-contract.test.ts` is the consumer. It runs the ownership sweep and the completeness check against these lists. This file only exports data and has no imports.

## Notes
- **Key shapes:** a path id is `METHOD /path/:param`, with the route as mounted and no trailing slash. A body or query id is `METHOD /path#field`, with `[]` marking an array, as in `lines[].productId`. A list is `METHOD /path`, either a customer read with no id in its path or a `…/search`.
- **Lists:** a list has no id to swap, so it is checked the other way round. Read as one customer, the answer must hold none of another's rows. The file calls this the MongoDB equivalent of Postgres row-level security, checked from outside.
- **Out of scope:** rows of staff and API keys are not covered. A module copied from `notes` inherits a staff-only rule that no sweep covers.
- **No module imports:** a tier without the shop also carries this file. The `module` field lets a checkout without that module drop the entry instead of failing the check.
- **New lists:** a new list must go in `OWNED_LIST` with a case, unless it is justified in `NOT_A_LIST`.
