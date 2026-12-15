---
source: src/modules/access/module.ts
source_sha256: 8309664ec322269fed87a96e65a235cad4e3a6eb0e7506d706ba56aaa7c929e8
context_sha256: 27274e53d686868a4e2b8149155fdfe3cb666d3f9781996f7304786a24297414
generated_at: 2026-12-14T11:06:39.097732+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/module.ts

## Purpose
Manifest entry for the `access` module, which owns the tenant and membership collections (the identity-and-access domain that `src/kernel/permissions.ts` and `src/kernel/ability.ts` query). It is deliberately routeless: it exposes no HTTP surface, and other modules consume it only through the `./services` barrel. Its one job in the manifest is to participate in personal-data export and erasure.

## Key elements
- **Default export**: an object `satisfies AppModule` with `name: 'access'` and a single `personalData` entry. No routes are declared.
- **`personalData[0]` (section `'roles'`)**:
  - `collect(subject)`: calls `accessService.membershipsOf(subject.userId)` and maps each membership to `{ role, scope }`. The tenant id is intentionally omitted: the deployment ships one site, and role/scope already answer "what can this account do" (Art. 15).
  - `erase({ userId }, session)`: calls `accessService.eraseMemberships(userId, session)`, so the erasure runs inside the caller's own hard-delete transaction.

## Relationships
- **`src/kernel/registry.ts`**: supplies the `AppModule` type that the manifest is checked against.
- **`src/modules/access/services/index.ts`**: supplies `accessService`, which provides `membershipsOf` and `eraseMemberships`. The module has no other logic of its own.
- **`src/modules/account/module.ts`** and **`src/modules/api-keys/module.ts`**: sibling module manifests. They are presumably registered through the same registry mechanism.
- **`tests/integration/erasure.test.ts`**: an integration test related to erasure, which this module's `erase` hook takes part in.

## Notes
- The `erase` hook must use the supplied `session`, because erasure is meant to join the caller's transaction rather than open its own.
- The module is routeless but still a module rather than kernel code. The reasoning is in `./model.ts` and `docs/understand/authorization.md#where-it-lives`.
