---
source: src/modules/access/module.ts
source_sha256: 8309664ec322269fed87a96e65a235cad4e3a6eb0e7506d706ba56aaa7c929e8
context_sha256: 2f7b64e616a21ee16a19d7f1709d31b2260724eacba1ad2a72567d17a46b89a2
generated_at: 2026-12-24T23:50:47.891536+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/module.ts

## Purpose
Manifest entry for the `access` module, which owns the tenant and membership collections (the identity-and-access domain that `src/kernel/permissions.ts` and `src/kernel/ability.ts` query). It is deliberately routeless: nothing in the boilerplate creates a site or grants a role over HTTP, so there are no URLs to mount. It still exists as a module rather than kernel code (rationale is in `./model.ts`; see also `docs/understand/authorization.md#where-it-lives`).

## Key elements
- **Default export** — an object `satisfies AppModule` with `name: 'access'` and a single `personalData` section. It declares no routes.
- **`personalData` section `'roles'`**:
  - `collect(subject)` calls `accessService.membershipsOf(subject.userId)` and maps each membership to `{ role, scope }` for the data-subject export.
  - `erase({ userId }, session)` calls `accessService.eraseMemberships(userId, session)`.

## Relationships
- **`src/kernel/registry.ts`** — supplies the `AppModule` type that the manifest is checked against.
- **`src/modules/access/services/index.ts`** — supplies `accessService`, which both `collect` and `erase` delegate to. The module holds no data logic of its own.
- **`src/modules/account/module.ts`** — the `erase` hook receives a `session` and "joins the caller's own hard-delete transaction". The caller is not named in this file, so don't assume it is the account module.
- **`tests/integration/erasure.test.ts`** — an integration test related to erasure. This file doesn't show what it asserts.

## Notes
- The export deliberately omits the tenant id. The deployment ships one site, so the id adds nothing a subject would recognise, and `role` and `scope` already answer "what can this account do" (the GDPR Art. 15 access request).
- `erase` takes the caller's `session` so membership deletion runs inside the caller's own transaction. It is not an independent commit.
- Other modules read or assign roles only through the services barrel, not through this manifest.
