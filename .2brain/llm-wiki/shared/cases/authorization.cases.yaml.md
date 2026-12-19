---
source: shared/cases/authorization.cases.yaml
source_sha256: 1030fdbdb40267a48fd2e45468aa727136b3c934bac8cc1c8304a827d707694c
context_sha256: 892c34bd93e92328cbdbc8cf035388b048066684b2dbce630411ff01dd54870e
generated_at: 2026-12-19T04:34:57.504495+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/authorization.cases.yaml

## Purpose
A shared, declarative table of authorization test cases that both backends (`boilerplate-node-backend` using CASL, and `boilerplate-php-laravel-backend` using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories, and each repository runs every case against its own implementation. The file emphasizes **deny** cases, and each `allow` serves as a control proving that a neighbouring `deny` comes from the rule rather than from an evaluator that refuses everything.

## Key elements
- `version: 1` — format version.
- `cases:` — list of cases. Each case is written to read as a single sentence.
- Case fields:
  - `name` — the sentence describing the case.
  - `caller` — the resolved caller: `id`, `scope` (`tenant` or `platform`, never both), `tenantId`. It holds rules either as a raw `permissions` list (pins specific rules, e.g. `[update:Note]`) or as a preset `role` (plus optional `audience`) expanded from `shared/rules/authorization-roles.generated.yaml`. Role cases follow the product when a role changes.
  - `action` — one of the actions in `authorization-keys.generated.yaml`.
  - `subject` — the CASL subject type.
  - `resource` — the row's attributes (e.g. `tenantId`, `userId`). If it is absent, the question is about the action alone, like a route guard would ask.
  - `expect` — `allow` or `deny`.
- Section groupings (by comment banner): scope invariant, own-rows vs. every-row (the Note module), visibility, separated actions, `read` not being a subset of other actions, default-deny and a non-writable audit trail, the `editor` role, the standalone dictionary rules (`Locale`/`Translation`), the `moderator` role, the `locales`/`translations` families, and staff actions (`display`, `admin`).
- Visible cases include the Note own/other/`admin:Note` cases, `read:Translation`, and an unknown subject (`NoSuchThing`) being denied even for an `admin` role with a `customer` audience.

## Relationships
- `shared/authorization-keys.generated.yaml` — defines the valid `action` values that cases reference. Permission strings like `update:Note` and `admin:Note` follow its action/subject naming.
- `scripts/audit/tier-parity/tier-parity.ts` — listed as a graph neighbor. The file content does not show how the two interact.

## Notes
- Because the file is byte-identical across both repos, edit it in lockstep. The two backends are twins only as far as this file says.
- Role-based cases expand a `role` (and `audience`) from `shared/rules/authorization-roles.generated.yaml`, which is referenced in comments but is not one of this file's graph neighbors.
- Own-rows rules (conditions on `userId`) must be dropped for a caller with no `id`. They must not compile to "userId is null" and match ownerless rows.
- Staff actions: `display` covers every row where `read` is limited to own rows. `admin` covers edit or remove of any row where `update` and `delete` are limited to own rows. A holder of a staff action also passes the plain action. `admin:Note` does not grant `read`.
- A concrete rule from the wrong scope must be inert, not merely unreachable through a route.
- Several section banners in the shown content have no cases under them, so a section heading doesn't guarantee coverage.
- The `translator` role was folded into `editor`. No shipped role holds exactly the `Locale`/`Translation` set, so those cases use raw `permissions`.
- A case that needs a paragraph to explain signals a model problem, not a case problem.
