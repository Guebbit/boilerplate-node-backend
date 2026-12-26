---
source: tests/cross-cutting/api-key-security.test.ts
source_sha256: 960ca49ff6ab695d92c1175d1c075f8795dcfc651f2e256cd1bf2dce9a8ca2a7
context_sha256: 0a4f3c0cb9100f5356fc03140fd4505cf9291c3f1f7b16ca4845bc73eeca6091
generated_at: 2026-12-25T00:43:07.961213+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/api-key-security.test.ts

## Purpose
A contract test that checks the OpenAPI spec (`openapi.yaml`) tells the truth about which operations accept an API key or a personal token. It derives the expected answer from the mounted routers and the permission rules. A route that gains or loses the relevant guard fails the test until the spec is updated.

## Key elements
- **`Security` type**: an operation's security requirements as the bundle holds them (`Record<string, string[]>[]`).
- **`KEY_AWARE_OPTIONAL_READS`**: a hand-maintained set, currently `GET /notes/{id}`. It names optional reads that mount no identity guard (`getAuth` only) but still give a key the wider view, such as drafts. The guards cannot find these, so they are listed by hand.
- **`specSecurity()`**: reads and parses `openapi.yaml` from `REPO_ROOT`. It returns a map from `METHOD /path` to that operation's `security` list, covering get, post, put, patch and delete.
- **`listsApiKey` / `listsPersonalToken`**: report whether a security list contains an `apiKeyAuth` or `personalTokenAuth` requirement.
- **`mounted`**: every route from `everyMountedRoute()`, with Express-style `:param` rewritten to `{param}` and the trailing slash removed. Only routes that have a matching spec operation are kept.
- **Test cases**:
  - A sanity check that more than 100 routes are mounted and more than 20 operations list `apiKeyAuth`. This stops the suite passing by comparing two empty lists.
  - A per-operation case (`it.each`) that checks the spec against the route.
    - `apiKeyAuth` is expected when the route mounts `isAuthOrCredential` and none of its permissions has a `stepUp`.
    - `personalTokenAuth` is expected under the same step-up condition when the route mounts `isAuthOrCredential` or `isAuthOrOwnerToken`.
    - Either scheme is also expected for operations in `KEY_AWARE_OPTIONAL_READS`.
  - A canary that holds the hand-list to the spec in both directions. Every listed operation must be optional in the spec (an empty requirement `{}`). Among optional operations, exactly the listed ones may list `apiKeyAuth`, and the same holds for `personalTokenAuth`.

## Relationships
- `src/kernel/permissions.ts`: provides `findRule` and `ruleId`. The test looks up each route permission's rule and reads its `stepUp` field to decide whether a key or token can be admitted.
- `tests/support/contract-routes.ts` (imported as `@tests/contract-routes`): provides `everyMountedRoute()`. Each route has a `method`, a `path`, a list of `guards` and a list of `permissions` (each with an `action` and `subject`).
- `tests/support/paths.ts` (imported as `@tests/paths`): provides `REPO_ROOT`, used to locate the spec file.

## Notes
- A key can never re-authenticate, and a token never counts as a fresh login. So any step-up permission excludes both schemes. The header comment gives the four `users` deletes as the example.
- A fork that adds a key-aware optional read must add it to `KEY_AWARE_OPTIONAL_READS`. The canary then checks that the spec agrees.
- The `admitsKey` and `admitsToken` step-up checks are duplicated inline. The two differ only in which guards they accept.
- The test calls `findRule(...)?.stepUp === undefined`, so a permission with no matching rule counts as having no step-up.
- Docs reference: `docs/understand/security.md#machine-to-machine-credentials`.
