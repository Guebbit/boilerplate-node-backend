---
source: tests/support/ownership-sweep.ts
source_sha256: d558eb8a84c9ec616d6e6c03b1b2a3b7c3b3790dce5e31907f54d9b9c63a5831
context_sha256: 289f1fcefadf93831e7e11c11560e7c256ad55cfa717b6e9302bc5c28ffb9632
generated_at: 2026-12-14T13:28:19.653183+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/ownership-sweep.ts

## Purpose
Shared machinery for the "ownership sweeps". Each sweep sends one request as customer B aimed at another customer's id, sends the same request aimed at an id that doesn't exist, and checks that the two answers can't be told apart. It exists so every owned-id case is judged by the same rules: parity, documented answer, unmoved state, and positive control.

## Key elements
- `Verb`: the HTTP verbs the contract uses (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`).
- `Attempt`: one request, with `method`, `path` (foreign id already substituted), `bearer` (the `Authorization` value), and optional `query` and `body`.
- `DocumentedAnswer`: what the contract says a foreign id answers.
  - `status` is required.
  - `code` is optional and is compared with `errors[0].code`.
  - `emptyPage` means a narrowing list filter must return 200 with `items: []`.
  - `without` is a string that must not appear anywhere in the response body.
- `OwnedCase`: one owned id under test.
  - `key` is the `OWNED_*` key the case covers.
  - `answer` is the `DocumentedAnswer`.
  - `aim(foreign)` builds the foreign or missing-id request.
  - `prepare?` builds fixtures right before the case runs.
  - `control?` builds the request with B's own id.
  - `controlPassed?` decides whether the control got past the lookup.
- `send(attempt)`: sends an `Attempt` through the real app using `api()` from `./http`. It sets the `Authorization` header, applies the query, and sends the body if there is one.
- `judge(owned, watch)`: runs one case and returns an array of one-line problem strings, each prefixed with `owned.key`. An empty array means the case holds.

## Relationships
- Imports `api` from `./http` and uses it as the supertest entry point in `send`.
- Imports `Response` as a type from `supertest`.
- The neighbor `tests/contract/ownership-contract.test.ts` presumably supplies the `OwnedCase` definitions and `watch` callbacks and calls `judge`. This file doesn't import it.
- `tests/support/api.ts` is a graph neighbor, but this file has no visible interaction with it.

## Notes
- `judge` checks, in order:
  - Any 422 on the foreign or missing request is a failure, because it means the request never reached the lookup.
  - Parity: the foreign and missing responses must have the same JSON-serialized `status`, `errors` and `items`.
  - The foreign status must equal the documented status.
  - The error code must match, if one is documented.
  - `emptyPage` and `without` are checked against the foreign response.
  - The `watch()` snapshot taken before the two attacks must equal the one taken after.
  - The control request must have passed. It uses `controlPassed` if given, otherwise it requires `status < 300`.
- The control exists so the two attacks can't "agree" by being stopped at the same earlier refusal, such as an empty cart, a step-up 401 or a limiter 429.
- `control` is omitted for path ids, since their 404 already pins the answer.
- The foreign request always runs before the missing one, and `watch` is read once before both and once after both.
- `judge` collects problems instead of throwing, so one case can report several failures.
- In `send`, the `Lowercase<Verb>` cast only restores supertest's method-name type, which `toLowerCase()` widens to `string`.
