---
source: shared/cases/authorization.cases.yaml
source_sha256: 85199c1168914d10867ab15edef243347e165456448f1c778f471c3db1bd0298
context_sha256: 0f441019e5b6eec39236067638ce979a29d84d5e0c3f92cde2c0db72cda74133
generated_at: 2026-12-29T05:10:18.176686+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/authorization.cases.yaml

## Purpose
A shared, declarative list of authorization test cases that both backends (`boilerplate-node-backend`, using CASL, and `boilerplate-php-laravel-backend`, using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories, and each repository runs every case against its own implementation. It is deny-heavy by design: each `allow` is a control that shows the neighbouring `deny` was earned by the rule and not by an evaluator that refuses everything.

## Key elements
- `version: 1` and a top-level `cases:` list.
- Case fields:
  - `name`: a one-sentence description of the case.
  - `caller`: the resolved caller, with `id`, `scope` (`tenant` or `platform`, never both) and `tenantId`. Rules come either from a raw `permissions` list (pins one rule) or from a preset `role` plus an optional `audience`. A role case follows the product when the role changes.
  - `action`: one of the actions in `authorization-keys.generated.yaml`.
  - `subject`: the CASL subject type.
  - `resource`: the row's attributes. If it is absent, the case asks about the action alone, which is what a route guard asks.
  - `expect`: `allow` or `deny`.
- Cases shown cover:
  - **Notes, own rows versus every row.** `update:Note` allows editing your own note but not someone else's. `updateAll:Note` and `deleteAll:Note` reach other people's notes.
  - **Staff actions stay separate.** `deleteAll` does not grant update, `updateAll` does not grant delete, and holders of the staff editor actions cannot read.
  - **Unknown subject.** A subject that does not exist (`NoSuchThing`) is denied, even for an `admin` with the `customer` audience.
  - **Dictionary rules on their own.** `read:Translation` allows reading translations.
- Section comments describe further groups: the scope invariant (a wrong-scope rule must be inert), visibility as a property of the row, `write` versus staff `update` and `delete`, `read` not being a subset of other actions, and the audit trail not being writable. They also cover the `editor` and `moderator` role cases, `locales.*` versus `translations.*` being unconnected, and a caller with no id not matching rows that have no owner. Many of those sections have no case entries in this copy.

## Relationships
- `scripts/audit/spec-drift/SKILL.md` is the only graph neighbour. This file is one of the specs that audit skill covers, so drift between the two repositories' copies shows up there.
- The header says roles are expanded from `rules/authorization-roles.generated.yaml`, and actions come from `authorization-keys.generated.yaml`. Role cases depend on the first of these.

## Notes
- The file must stay byte-identical across both repositories. Edit it in one place and sync the copy.
- Use a raw `permissions` list to test the model itself, and a `role` to test the product's role definitions.
- `scope` is `tenant` or `platform`, never both. A concrete rule from the wrong scope must be inert.
- A caller with no id must not match ownerless rows. The own-rows rule is dropped, not compiled into "userId is null".
- Staff actions (`readAll`, `updateAll`, `deleteAll`) are the "any row" versions of `read`, `update` and `delete`. A holder of a staff action also passes the plain action, so one query serves both.
- Many section headers have no cases below them in this copy. Don't treat an empty section as proof that the behavior is untested.
