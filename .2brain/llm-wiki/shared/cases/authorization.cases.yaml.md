---
source: shared/cases/authorization.cases.yaml
generated_at: 2026-12-14T07:28:26.303973+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/authorization.cases.yaml

## Purpose

A shared, language-neutral table of authorization test cases that both backends (`boilerplate-node-backend` using CASL, and `boilerplate-php-laravel-backend` using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories, and each repo runs every case against its own implementation. It deliberately emphasizes `deny` cases, because a widened scope would not fail a happy-path-only suite. Each `allow` exists as the control for a neighbouring `deny`.

## Key elements

- `version: 1` and a top-level `cases:` list.
- **Case shape**: `name` (a one-sentence description), `caller`, `action`, `subject`, optional `resource`, and `expect` (`allow` or `deny`).
- **`caller`**: has `id`, `scope` (`tenant` or `platform`, never both), and optionally `tenantId`. It holds rules either as a raw `permissions` list (e.g. `[update:Note]`, to pin one rule) or as a preset `role` plus an optional `audience`. A role is expanded from `authorization-roles.generated.yaml` (the header comment refers to it as `rules/authorization-roles.generated.yaml` and as `shared/rules/authorization-roles.generated.yaml`) and the audience's rules are unioned in, so those cases follow the product when a role changes.
- **`action`**: one of the actions in `authorization-keys.generated.yaml`.
- **`subject`**: the CASL subject type.
- **`resource`**: the row's attributes. If it is absent, the case asks about the action alone, as a route guard would.
- **Case groups** (as section headers): the scope invariant; the notes module's own-row vs. staff `admin` doors; visibility; separated actions; `read` not being a subset of other actions; nothing granted by default (including an unknown subject, which is denied even for the most privileged caller); the `editor` role; the dictionary rules (`Locale`, `Translation`) on their own; the `moderator` role; the `locales.*` and `translations.*` families being unconnected; the staff actions `display` and `admin`; and a caller with no id not matching ownerless rows.

## Relationships

- `shared/authorization-keys.generated.yaml` defines the valid `action` values that cases refer to.
- `scripts/audit/tier-parity/tier-parity.ts` and `scripts/audit/spec-drift/SKILL.md` are audit tooling linked to this file in the dependency graph. The file's content does not show how they use it.

## Notes

- The file must stay byte-identical across the two repos, or the "twins" guarantee fails.
- The rule for each case: if it needs a paragraph to explain, the model is wrong, not the case.
- A raw `permissions` list pins a single rule. A `role` case tracks product changes to that role.
- Staff actions (`admin`, `display`) imply the plain action, but not the other way round. For example, `admin:Note` allows update and delete on others' notes but does not allow `read`.
- A caller with no `id` must not match ownerless rows. An own-rows rule is dropped, not compiled into "userId is null".
- A concrete rule seeded from the wrong scope must be inert, not merely unreachable through a route.
- Several section headers in the file have no cases below them, so the file may be partly trimmed. Don't assume every group listed above is fully populated.
