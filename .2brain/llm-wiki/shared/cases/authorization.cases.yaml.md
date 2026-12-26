---
source: shared/cases/authorization.cases.yaml
source_sha256: 43bb20e0416ac4bee132f1a200902d8f48d78f35c5a093839e95d39e03688d62
context_sha256: 63653a82326792e6a2c888074b21668c89cf4073e26022de494a8fb85f543697
generated_at: 2026-12-24T23:36:02.073071+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/authorization.cases.yaml

## Purpose
A language-neutral table of authorization cases that both backends (`boilerplate-node-backend`, using CASL, and `boilerplate-php-laravel-backend`, using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories. Each repository runs every case against its own implementation, so the two backends are twins only as far as this file says. It is deny-heavy by design. Each `allow` is the control for a neighbouring `deny`, which shows that a deny came from the rule and not from an evaluator that refuses everything.

## Key elements
- **`version: 1`** and a **`cases:`** list. Each case has `name`, `caller`, `action`, `subject`, an optional `resource`, and `expect` (`allow` or `deny`).
- **`caller`**: has `id`, `scope` (`tenant` or `platform`, never both) and `tenantId`. It holds rules in one of two ways:
  - a raw `permissions` list such as `[update:Note]`, which pins one rule and tests the model itself;
  - a preset `role` (for example `admin` or `editor`), plus an optional `audience`, which each side expands from the roles file. Role cases follow the product when a role changes.
- **`action`**: one of the actions declared in `authorization-keys.generated.yaml`.
- **`subject`**: the CASL subject type, such as `Note`, `Account`, `User`, `Locale`, `AuditLog` or `ObservabilitySnapshot`.
- **`resource`**: the row's attributes. If it is absent, the case asks about the action alone, as a route guard would.
- **Case groups** (section comments):
  - the scope invariant: a tenant admin cannot read platform data, and bare `manage` is never satisfied by tenant rules;
  - a mis-seeded platform rule held by a tenant caller must be inert;
  - Note own-row `update` versus the staff `updateAll`;
  - visibility: a guest cannot read an inactive `Locale`;
  - separated actions: `write:Account` does not imply `update` or `delete`, and `ban:User` is separate from `update:User`;
  - nothing is granted by default: `AuditLog` cannot be updated, and an unknown subject is denied even for an admin;
  - the `editor` role is denied reading `User`;
  - the dictionary rules on their own (`Locale` and `Translation`).

## Relationships
- `shared/authorization-keys.generated.yaml`: defines the valid `action` values that cases use.
- `shared/rules/authorization-roles.generated.yaml`: each side expands a case's `role` (plus its `audience` rules) from this file. Role-based cases such as the `editor` ones track changes to it.
- `scripts/audit/spec-drift/SKILL.md`: a neighbouring audit skill in the dependency graph. The visible content does not show how the two interact.

## Notes
- Every case should be a single sentence. The header says that if a case needs a paragraph to explain, the model is wrong.
- The file must stay byte-identical across the two repositories.
- `write` is the customer's own verb. It answers `read` with the same own-rows condition, but it never stands in for the staff `update` or `delete`.
- `updateAll` and `readAll` are the unconditioned staff variants of `update` and `read`.
- The dictionary-rules section notes that no shipped role holds exactly the `Locale` and `Translation` set, because `translator` was folded into `editor`. Those cases check the rules rather than any role.
