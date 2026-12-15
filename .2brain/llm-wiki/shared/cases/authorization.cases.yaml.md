---
source: shared/cases/authorization.cases.yaml
source_sha256: 49753052425d6345d3b61935b1bdbda00fb5fad162e141cbceca284b246aaab2
context_sha256: fba57f5a40884fc39cde4aff22397603a6a474de146e8ded444edf322fc2206c
generated_at: 2026-12-14T10:18:02.081958+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/authorization.cases.yaml

## Purpose
A shared, language-neutral table of authorization test cases that both backends (`boilerplate-node-backend` using CASL, and `boilerplate-php-laravel-backend` using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories. Each repo runs every case against its own implementation, so the file defines how far the two are "twins". It is deliberately weighted toward `deny` cases. Each `allow` exists as a control that shows a neighbouring `deny` was earned by the rule and not by an evaluator that refuses everything.

## Key elements
- `version: 1` and a top-level `cases:` list.
- Each case has `name`, `caller`, `action`, `subject`, an optional `resource`, and `expect` (`allow` or `deny`).
- `caller`: `id`, `scope` (`tenant` or `platform`, never both), `tenantId`, plus rules given in one of two ways:
  - a raw `permissions` list such as `[update:Note]`, which pins specific rules and tests the model itself;
  - a preset `role`, optionally with an `audience`, which each side expands from `shared/rules/authorization-roles.generated.yaml`. Role cases follow the product when a role changes.
- `action` must be one of the actions in `authorization-keys.generated.yaml`.
- `subject` is the CASL subject type.
- `resource` holds the row's attributes. When it is absent, the case asks about the action alone, as a route guard does.
- Case groups, in file order:
  - Scope invariant: a tenant admin cannot read `ObservabilitySnapshot`, a platform operator can, a bare `manage` is denied, and a wrong-scope rule is inert.
  - Notes: own-row `update:Note` against `admin:Note` on any row, and `update` not implying `delete`.
  - Visibility: a guest cannot read an inactive `Locale`.
  - Separated actions on `User`: `update`, `ban` and `delete` are independent.
  - Nothing granted by default: `AuditLog` cannot be updated, and an unknown subject is denied.
  - `editor` role: it may not read accounts.
  - Dictionary rules on their own: `create:Locale`, `display:Locale`, `read:Translation`.
  - `moderator` role: it may ban accounts but not read the audit log.
  - Cross-family `locales` and `translations` checks, which the visible content shows starting with `update:Translation` against `Locale`.

## Relationships
- `shared/authorization-keys.generated.yaml` lists the valid `action` values, and the case `action` fields refer to it.
- `shared/rules/authorization-roles.generated.yaml` supplies the rule sets that `role` and `audience` callers expand into. Role-based cases track changes to it.
- `scripts/audit/tier-parity/tier-parity.ts` and `scripts/audit/spec-drift/SKILL.md` are audit tooling in the graph around this file. The visible content does not show how they use it.
- `shared/cases/crypto.cases.yaml` and `shared/cases/env-booleans.cases.yaml` are sibling shared case files. The same cross-backend pattern applies to them.

## Notes
- Edit the file in both repositories so the bytes stay identical.
- Every case should read as a single sentence. A case that needs a paragraph to explain points to a problem in the model.
- Use `permissions` to pin a single rule. Use `role` when the case should follow role changes.
- The `permissions` lists use `action:Subject` strings such as `read:User`.
- Some comment blocks, such as the "`read` is not a subset" one, are headings with no cases visible under them.
