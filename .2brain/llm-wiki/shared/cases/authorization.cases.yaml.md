---
source: shared/cases/authorization.cases.yaml
source_sha256: 85199c1168914d10867ab15edef243347e165456448f1c778f471c3db1bd0298
context_sha256: 63653a82326792e6a2c888074b21668c89cf4073e26022de494a8fb85f543697
generated_at: 2026-12-24T23:24:00.319604+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/authorization.cases.yaml

## Purpose
A shared, language-neutral table of authorization test cases that both backends must answer identically. The file is committed byte-for-byte in `boilerplate-node-backend` (CASL) and `boilerplate-php-laravel-backend` (an evaluator over `spatie/laravel-permission`). Each repo runs every case against its own implementation, and the two backends are treated as twins only as far as this file covers. It holds the deny cases on purpose. Each `allow` is a control that shows a neighbouring `deny` came from the rule and not from an evaluator that refuses everything.

## Key elements
- `version: 1` and a top-level `cases:` list.
- Each case has `name` (a one-sentence description), `caller`, `action`, `subject`, optional `resource` and `expect` (`allow` | `deny`).
- `caller` has `id`, `scope` (`tenant` or `platform`, never both) and `tenantId`. Its rules come either from a raw `permissions` list (e.g. `[update:Note]`) or from a preset `role` plus an optional `audience`.
  - A raw list pins one rule and tests the model itself.
  - A `role` case follows the product when roles change.
- `action` must be one of the actions in `authorization-keys.generated.yaml`.
- `subject` is the CASL subject type.
- `resource` holds the row's attributes, such as `tenantId` and `userId`. If it is absent, the case asks about the action alone, which is what a route guard asks.
- The visible cases are grouped under section banners:
  - **Notes, own vs. all:** `update:Note` allows editing your own note and denies someone else's. `updateAll:Note` and `deleteAll:Note` allow acting on others' notes.
  - **Staff actions:** `updateAll` and `deleteAll` do not imply each other, and neither implies `read`.
  - **Unknown subject:** an unknown subject (`NoSuchThing`) is denied even for an admin.
  - **Dictionary rules:** a standalone `read:Translation` case.
- Several banners, such as the scope invariant, visibility, the separated actions, the editor, the moderator and own-rows with no caller id, have no cases in the content shown.

## Relationships
- `shared/authorization-keys.generated.yaml` defines the valid `action` values for the cases.
- `shared/rules/authorization-roles.generated.yaml` is where each side expands a `role` (plus any `audience` rules) into concrete rules. Role-named cases (`editor`, `moderator`, `admin`) therefore follow that file.
- `scripts/audit/spec-drift/SKILL.md` is a graph neighbour. The file content doesn't show how the two interact.

## Notes
- Because the file is committed in both repos, edits must keep the bytes identical.
- Staff actions (`readAll`, `updateAll`, `deleteAll`) are broader forms of the plain action. A route guard asks for the staff action, so a rule every signed-in account holds can't open a staff door. A holder of the staff action also passes the plain one.
- A caller with no `id` must not match ownerless rows through a stray own-rows rule. The rule is dropped, not compiled into "userId is null".
- A concrete rule from the wrong scope must be inert, not merely unreachable through a route.
- `locales.*` and `translations.*` share a module but name different subjects. Holding one grants nothing on the other.
- No shipped role holds exactly the `Locale`/`Translation` rules, because `translator` was folded into `editor`. The raw-permission cases test those rules directly.
- The audit trail is not writable by anyone.
- The header says a case that needs a paragraph to explain means the model is wrong.
