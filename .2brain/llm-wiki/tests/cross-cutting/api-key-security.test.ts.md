---
source: tests/cross-cutting/api-key-security.test.ts
source_sha256: 0d142dcd82241644e827e0e1d6e54a8dc75a2d7ced5d4eb23cbdb419601337cd
context_sha256: 0a4f3c0cb9100f5356fc03140fd4505cf9291c3f1f7b16ca4845bc73eeca6091
generated_at: 2026-12-14T12:53:13.333370+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/api-key-security.test.ts

## Purpose
A contract test that checks the OpenAPI spec (`openapi.yaml`) states truthfully which operations an API key can use. An operation should list `apiKeyAuth` in its `security` exactly when its route mounts the `isAuthOrCredential` guard and none of its permissions require step-up. A key can't re-authenticate, so step-up operations, such as the four `users` deletes, are not offered to it. If a route gains or loses the guard, the test fails until the spec is updated.

## Key elements
- `Security`: type for an operation's security requirements, an array of `Record<string, string[]>`.
- `KEY_AWARE_OPTIONAL_READS`: a hand-maintained `Set` of operations that are anonymous-readable but give an API key a wider view. It is empty on core. These reads mount only `getAuth`, with no identity guard, so the guards can't detect them.
- `specSecurity()`: reads and parses `openapi.yaml` from `REPO_ROOT`. It returns a `Map` from `"METHOD /path"` to that operation's `security` list. It covers get, post, put, patch and delete.
- `listsApiKey(security)`: true if any requirement in the list contains `apiKeyAuth`.
- `security`: the module-level result of `specSecurity()`.
- `mounted`: every route from `everyMountedRoute()`, with its path converted from `:param` to `{param}` and its trailing slash removed. Only routes that have an operation in the spec are kept.
- Test cases, in the `describe` block "apiKeyAuth in the contract matches the routes that admit a key":
  - **Sanity check:** more than 100 mounted routes and more than 20 spec operations list `apiKeyAuth`, so the comparison isn't between two empty lists.
  - **Per-route (`it.each`):** `listsApiKey` must equal `admitsKey || KEY_AWARE_OPTIONAL_READS.has(operation)`. A route admits a key when its guards include `isAuthOrCredential` and every one of its permissions resolves, via `findRule(ruleId(action, subject))`, to a rule with no `stepUp`.
  - **Canary:** each hand-listed optional read must appear among the spec operations that have an empty (anonymous) security requirement. The spec operations that are optional and also list `apiKeyAuth` must exactly equal the hand list, so the list is held to the spec in both directions.

## Relationships
- `src/kernel/permissions.ts`: provides `findRule` and `ruleId`, used to look up each route permission's rule and check for `stepUp`.
- `tests/support/contract-routes.ts` (imported as `@tests/contract-routes`): provides `everyMountedRoute()`. Each route has `method`, `path`, `guards` and `permissions`.
- `tests/support/paths.ts` (imported as `@tests/paths`): provides `REPO_ROOT`, used to locate the spec file.

## Notes
- A fork that adds a key-aware optional read must add it to `KEY_AWARE_OPTIONAL_READS`. The canary then checks the list against the spec.
- Routes with no matching operation in the spec are silently filtered out and not checked.
- The file's header points to `docs/understand/security.md#machine-to-machine-credentials` for background.
