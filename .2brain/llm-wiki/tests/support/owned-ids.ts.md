---
source: tests/support/owned-ids.ts
source_sha256: 62b529a36edb96e288ee2ba9cf45efe5709c78090c87ecb0be9ceafc7390b393
context_sha256: 42a8c47ae48c2290812e44c74d6818bcc2443ae5e867c885493592fcf7ef7721
generated_at: 2026-12-14T13:28:09.378397+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/owned-ids.ts

## Purpose
A hand-sorted registry of every id a customer can put in a request, classified by what kind of id it is. The ownership sweep (`tests/contract/ownership-contract.test.ts`) holds each `OWNED_*` entry to one claim: another customer's id must answer exactly like an id that does not exist. For lists, which have no id to swap, the claim is that reading as one customer returns none of another's rows. The file has no module imports, so a tier without the shop can carry it too.

## Key elements
- `OwnedId` is `{ key, module }`. `key` is the route, plus a field where relevant. `module` is the folder under `src/modules/` that mounts the route.
- Key shapes:
  - Path id: `METHOD /path/:param`.
  - Body or query id: `METHOD /path#field`, with `[]` marking an array (`lines[].productId`).
  - List: `METHOD /path`, or a `…/search` route.
- `of(module, keys)` is a private helper that builds the `OwnedId[]` for one module.
- `NOT_AN_OWNED_ID` lists ids that name no owned row, such as a method or provider name. It currently holds only `account` routes (`:method`, `:provider`).
- `NOT_AN_ID_BY_NAME` lists request properties named `*Id` that are not typed `Id`. It is currently empty.
- `OWNED_PATH` lists path ids that must answer 404 for another customer's row. It currently holds the `account` session routes.
- `OWNED_BODY` lists body ids that must answer like a missing row, with the documented status. It is currently empty.
- `OWNED_FILTER` lists list filters where a foreign id narrows the list to an empty page. It is currently empty.
- `NotAList` extends `OwnedId` with a `reason`. `NOT_A_LIST` holds customer reads with no path id whose answer is not a list of someone's rows (`GET /account`, `/account/reauth`, `/account/2fa`, `/account/export`). Each carries the same reason: the id comes from the session.
- `OWNED_LIST` lists reads of the caller's rows (account sessions, OAuth links, consultations). The check seeds A twice and B once, reads as A, and expects none of B's markers. Single objects, counts and live streams are included too.
- `OWNED_EXPORT` holds `GET /account/export/file`. It is swept once for all modules by the cross-cutting export isolation test, not per module.
- `OWNED_WRITE` holds writes with no path id that act on "all of mine" (`DELETE /account/sessions`). A acts, and B's rows must be unchanged.
- `FAMILIES` groups `NOT_AN_OWNED_ID`, `OWNED_PATH`, `OWNED_BODY` and `OWNED_FILTER`, for the completeness check.
- `LIST_FAMILIES` groups `NOT_A_LIST`, `OWNED_LIST` and `OWNED_EXPORT`, for the list completeness check.

## Relationships
- `tests/contract/ownership-contract.test.ts` is the consumer named in the file header. It runs the sweeps over these lists and the completeness check described below.

## Notes
- The sorting is manual, but finding ids is not. The completeness check derives every path, body and query id from the mounted routes and `openapi.yaml`. It fails when an id is in no list, or when a list entry is no longer derived.
- `OWNED_WRITE` entries are not derived, because a write names no list. The sweeps only check that each entry is still mounted.
- The `module` field lets a checkout without that module drop the entry instead of failing the check.
- Rows of staff and API keys are out of scope. The header warns that a module copied from `notes` inherits a staff-only rule that no sweep covers.
- Most families are currently empty or contain only `account` and `audit-logs` entries.
