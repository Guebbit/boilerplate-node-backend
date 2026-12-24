---
source: tests/cross-cutting/api-key-security.test.ts
source_sha256: d1dee40ff271f95584420aff34227e7197960ca4a96f455c55243c2629054ceb
context_sha256: 0a4f3c0cb9100f5356fc03140fd4505cf9291c3f1f7b16ca4845bc73eeca6091
generated_at: 2026-12-24T04:30:46.730495+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/api-key-security.test.ts

## Purpose
A contract test that checks the OpenAPI spec (`openapi.yaml`) states truthfully which operations accept an API key (`apiKeyAuth`) or a personal token (`personalTokenAuth`). The expected values are derived from the mounted routers, not hand-maintained. A route that gains or loses the relevant guard fails the test until the spec is updated to match.

## Key elements
- **`specSecurity()`**: Parses `openapi.yaml` from `REPO_ROOT`. Returns a map from `"METHOD /spec/{path}"` to each operation's `security` list. It covers get, post, put, patch and delete.
- **`listsApiKey` / `listsPersonalToken`**: Return true if any requirement in an operation's security list names `apiKeyAuth` or `personalTokenAuth`.
- **`mounted`**: Every route from `everyMountedRoute()`. Express-style `:param` is rewritten to `{param}` and any trailing slash is dropped. Only routes that have a matching operation in the spec are kept.
- **`KEY_AWARE_OPTIONAL_READS`**: A hand-maintained set, currently `GET /notes/{id}`. It holds anonymous-readable operations that give a key a wider view, such as drafts. These mount only `getAuth` with no identity guard, so the route guards cannot identify them.
- **Per-route `it.each` case**:
  - A key is admitted when the route has the `isAuthOrCredential` guard and none of its permissions' rules (looked up with `findRule(ruleId(action, subject))`) has a `stepUp`.
  - A token is admitted on the same step-up condition when the route has `isAuthOrCredential` or `isAuthOrOwnerToken`.
  - The spec must list each scheme exactly when the route admits it, or when the operation is in `KEY_AWARE_OPTIONAL_READS`.
- **Sanity case**: Asserts that `mounted` is non-empty, so the suite doesn't pass by comparing two empty lists.
- **Canary case**: Finds the spec operations whose security includes an empty requirement `{}`, meaning optional auth. It checks that every hand-listed read is among them. It also checks that the optional operations listing `apiKeyAuth`, and those listing `personalTokenAuth`, are exactly the hand-listed set. This holds the list to the spec in both directions.

## Relationships
- **`src/kernel/permissions.ts`**: Supplies `findRule` and `ruleId`, used to check whether a route's permission rules have a `stepUp`.
- **`tests/support/contract-routes.ts`**: Supplies `everyMountedRoute()`, which provides each route's method, path, `guards` and `permissions`.
- **`tests/support/paths.ts`**: Supplies `REPO_ROOT`, used to locate the spec file the test reads.

## Notes
- A step-up permission excludes a route from both key and token admission. The header comment gives the reasoning: a key can never re-authenticate, and a token never counts as a fresh login. It cites the four `users` deletes as the example.
- A fork that adds an optional read that is aware of keys must add it to `KEY_AWARE_OPTIONAL_READS`. The canary case fails otherwise.
- Test files import via the `@tests/...` and `@kernel/...` aliases.
- The header links to `docs/understand/security.md#machine-to-machine-credentials`.
