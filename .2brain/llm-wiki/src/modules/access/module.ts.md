---
source: src/modules/access/module.ts
source_sha256: 8309664ec322269fed87a96e65a235cad4e3a6eb0e7506d706ba56aaa7c929e8
context_sha256: aa067ccad761c18a5e2f388bd80f46a256d3c207f28bd744474bfbabae4ff24e
generated_at: 2026-12-29T06:15:09.066687+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/module.ts

## Purpose
Manifest entry for the `access` module, which owns the tenant and membership collections (the identity-and-access domain that `kernel/permissions.ts` and `kernel/ability.ts` query). It is deliberately routeless: nothing in the boilerplate creates a site or grants a role over HTTP, so it exposes no URLs. It still registers as a module and contributes one personal-data section (roles) that is both exported and erased.

## Key elements
- **Default export** — an object `satisfies AppModule` with `name: 'access'`, no routes, and a single `personalData` entry.
- **`personalData` section `'roles'`**
  - `collect(subject)` calls `accessService.membershipsOf(subject.userId)` and maps each membership to `{ role, scope }`. It leaves out the tenant id on purpose. This deployment has one site, so the id adds nothing a subject would recognise, and role/scope already answer "what can this account do" for Art. 15.
  - `erase({ userId }, session)` calls `accessService.eraseMemberships(userId, session)`. It joins the caller's hard-delete transaction through the passed `session`.

## Relationships
- **`src/kernel/registry.ts`** — supplies the `AppModule` type that the manifest must satisfy.
- **`src/modules/access/services/index.ts`** — the barrel supplying `accessService`. The module's only data access goes through it (`membershipsOf`, `eraseMemberships`).
- **`src/modules/access/openapi.yaml`** — the module's API spec. This file defines no routes.
- **`src/modules/account/module.ts`, `api-keys/module.ts`, `personal-tokens/module.ts`, `users/module.ts`** — sibling modules in the graph. The header says every module that reads or assigns a role consumes access through the services barrel, not through this file.
- **`tests/integration/erasure.test.ts`** — an integration test that touches erasure. It is a graph neighbor of this file.

## Notes
- Nothing is shared over HTTP. Other modules must use the services barrel, not reach into the collections.
- The `erase` hook takes a `session` so that membership deletion commits or rolls back with the caller's hard-delete transaction.
- Rationale for being a module rather than kernel code lives in `./model.ts`. Authorization background is in `docs/understand/authorization.md#where-it-lives`.
