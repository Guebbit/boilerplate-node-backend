---
source: shared/cases/authorization.cases.yaml
source_sha256: 6f8d94552abfa85914d9f95d17d7988348c4439a17eefc725852f25ec69c15af
context_sha256: 98110c4666297e383b8ede3877ed1764cffce1f11694df77e099a4b4a0ac1395
generated_at: 2026-12-29T05:57:20.925967+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/authorization.cases.yaml

## Purpose
A shared, language-neutral test-case table for authorization. Both `boilerplate-node-backend` (CASL) and `boilerplate-php-laravel-backend` (an evaluator over `spatie/laravel-permission`) commit it byte-for-byte and run every case against their own implementation. The two backends are "twins" only as far as this file says. It is deliberately weighted toward **deny** cases. Each `allow` exists as a control proving a neighbouring `deny` was earned by the rule and not by an evaluator that refuses everything.

## Key elements
- `version: 1` and a `cases:` list. Each case has a sentence-style `name`, then `caller`, `action`, `subject`, an optional `resource` and `expect`.
- **`caller`**: `id` (may be `null` for a guest), `scope` (`tenant` or `platform`, never both), `tenantId`. Rules come either from a raw `permissions` list, such as `[update:Note]`, which pins one rule, or from a preset `role` plus `audience`. Role cases are expanded from `rules/authorization-roles.generated.yaml`, so they follow the product when a role changes.
- **`action`**: one of the actions in `authorization-keys.generated.yaml`. The cases use `read`, `create`, `update`, `delete`, `write`, `ban`, `manage`, plus staff variants such as `updateAll` and `readAll`.
- **`subject`**: the CASL subject type, for example `Note`, `Account`, `User`, `Locale`, `Translation`, `AuditLog` or `ObservabilitySnapshot`.
- **`resource`**: the row's attributes, such as `tenantId`, `userId` and `active`. If it is absent or `{}`, the question is about the action alone, which is what a route guard asks.
- **`expect`**: `allow` or `deny`.
- Cases are grouped under banner comments. The visible groups are:
  - the scope invariant
  - own rows versus all rows (`Note`)
  - row visibility (inactive `Locale`)
  - the separated actions (`write:Account`, `ban:User`, the support desk)
  - default-deny (`AuditLog`, an unknown subject)
  - the editor role
  - the standalone dictionary rules (`Locale`, `Translation`)

## Relationships
- `shared/contracts/authorization-keys.root.yaml`: the header says `action` must be one of the actions in `authorization-keys.generated.yaml`. The `.root` contract looks like its source, but this file doesn't say so.
- `shared/rules/authorization-roles.generated.yaml`: this is not a listed neighbour, but role-based cases expand from it, and the file's own comments reference it.
- `ARCHITECTURE.md`, `CLAUDE.md` and `scripts/audit/spec-drift/SKILL.md`: these are graph neighbours. This file's content doesn't show how it interacts with them. Based on its name, the spec-drift skill probably checks that the two backends' copies don't diverge.

## Notes
- The file must stay byte-identical in both repositories. Edit it in both or in neither.
- Scope invariant: a platform rule held by a tenant caller must be inert, and holding every tenant rule must not satisfy a bare `manage` on platform subjects.
- Separated actions:
  - `write` is the customer's own verb and does not stand in for `update` or `delete`.
  - `ban` is split from `update`, and the cases show `update:User` does not grant it.
  - Plain `update:Note` is narrowed to the caller's own rows. `updateAll` has no owner condition.
- `write:Account` also answers `read`, and the own-rows condition applies to both.
- The `editor` role has no access to accounts (`User`).
- The `Locale` and `Translation` cases use raw permission lists on purpose. No shipped role holds exactly that set, because `translator` was folded into `editor`.
- Each case should read as one sentence. If a case needs a paragraph to explain, the header says the model is wrong.
