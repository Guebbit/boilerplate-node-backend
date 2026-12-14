---
source: tests/cross-cutting/api-key-security.test.ts
source_sha256: 03e7fee3ae5a3192117d313edb485046f4bcb616e7d76dd8809d58780c818265
context_sha256: 0a4f3c0cb9100f5356fc03140fd4505cf9291c3f1f7b16ca4845bc73eeca6091
generated_at: 2026-12-14T08:26:11.126941+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/api-key-security.test.ts

## Purpose
A contract test that checks the OpenAPI spec (`openapi.yaml`) honestly states which operations an API key can use. An operation should list `apiKeyAuth` in its `security` exactly when its mounted route uses the `isAuthOrCredential` guard and none of its permissions require step-up. The expectation is derived from the mounted routers, so a route that gains or loses the guard fails the test until the spec is updated.

## Key elements
- `Security`: type for an operation's security requirements, an array of `Record<string, string[]>`.
- `KEY_AWARE_OPTIONAL_READS`: hand-maintained `Set` of operations that are anonymous-readable but give a key a wider view. These mount only `getAuth`, so the guards can't identify them. It is empty on core, and a fork that adds one lists it here.
- `specSecurity()`: parses `openapi.yaml` from `REPO_ROOT` and returns a `Map` of `METHOD /spec/{path}` to that operation's `security` list. It covers get, post, put, patch and delete.
- `listsApiKey(security)`: true if any requirement includes `apiKeyAuth`.
- `mounted`: every mounted route from `everyMountedRoute()` that has a spec operation. Express-style `:param` is converted to `{param}` and the trailing slash is stripped so the key matches the spec's spelling.
- Test cases in `describe('apiKeyAuth in the contract matches the routes that admit a key')`:
  - A sanity check that `mounted` is non-empty, so the test never compares two empty lists.
  - A per-operation `it.each` case. `admitsKey` is true when the route's guards include `isAuthOrCredential` and every permission's rule (via `findRule(ruleId(action, subject))`) has no `stepUp`. The spec's `listsApiKey` must equal `admitsKey || KEY_AWARE_OPTIONAL_READS.has(operation)`.
  - A canary that holds the hand-listed optional reads to the spec in both directions. Every listed operation must have an optional (empty-object) security requirement. The spec operations that are optional and list `apiKeyAuth` must equal the set exactly.

## Relationships
- `src/kernel/permissions.ts`: provides `findRule` and `ruleId`, used to look up each route's permission rule and check for `stepUp`.
- `tests/support/contract-routes.ts` (imported as `@tests/contract-routes`): provides `everyMountedRoute()`, which supplies each route's `method`, `path`, `guards` and `permissions`.
- `tests/support/paths.ts` (imported as `@tests/paths`): provides `REPO_ROOT`, used to locate the spec file.

## Notes
- A key can never re-authenticate, so step-up operations, such as the four `users` deletes, are intentionally not offered to keys.
- The per-route comparison covers only routes whose operation exists in the spec.
- The file links to `docs/understand/security.md#machine-to-machine-credentials` for background.
