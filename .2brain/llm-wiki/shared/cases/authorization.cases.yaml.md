---
source: shared/cases/authorization.cases.yaml
source_sha256: 49753052425d6345d3b61935b1bdbda00fb5fad162e141cbceca284b246aaab2
context_sha256: 8be8e649a83aa7d9da7f3344a007ed4733478235690af22b151d63d181e2e4fe
generated_at: 2026-12-19T06:09:18.789370+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/authorization.cases.yaml

## Purpose
A language-neutral table of authorization test cases that both backends (`boilerplate-node-backend`, using CASL, and `boilerplate-php-laravel-backend`, using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories, and each runs every case against its own implementation. It deliberately favors deny cases. Each `allow` exists as a control proving that the neighbouring `deny` came from the rule and not from an evaluator that refuses everything.

## Key elements
- `version: 1` and a top-level `cases:` list.
- **Case shape:**
  - `name`: a one-sentence description of the case.
  - `caller`: the resolved caller. It has `id`, `scope` (`tenant` or `platform`, never both) and `tenantId`. Its rules come either from a raw `permissions` list (such as `read:User`) or from a preset `role` that is optionally paired with an `audience`.
  - `action`: one of the actions in `authorization-keys.generated.yaml`.
  - `subject`: the CASL subject type.
  - `resource`: the row's attributes. If it is absent, the question is about the action alone, as a route guard asks.
  - `expect`: `allow` or `deny`.
- **Case groups visible in the file:**
  - **Scope invariant:**
    - A tenant admin is denied `read` on `ObservabilitySnapshot`.
    - A platform operator holding `read:ObservabilitySnapshot` is allowed.
    - A bare `manage` is denied even for a caller holding every tenant rule.
    - A tenant caller holding a platform rule by mistake is denied.
  - **Notes ownership:**
    - `update:Note` allows editing only the caller's own notes.
    - `admin:Note` allows editing anyone's.
    - `update:Note` alone does not allow `delete`.
  - **Visibility:** a guest cannot read an inactive `Locale`.
  - **Separated actions on `User`:** `update`, `ban` and `delete` are independent.
  - **Audit log:** it is readable with `read:AuditLog` and is not updatable by anyone. Unknown subjects are denied.
  - **Role cases:**
    - `editor` may not read `User`.
    - `moderator` may `ban` a `User` but may not read `AuditLog`.
  - **Dictionary rules on their own:** `create:Locale`, `display:Locale` (which reads a draft locale) and `read:Translation`.
  - **Locale and Translation independence:** holding `update:Translation` grants nothing on `Locale`.

## Relationships
- `shared/authorization-keys.generated.yaml` is the source of the valid `action` values, and the cases' permission strings follow its `action:Subject` form.
- `shared/rules/authorization-roles.generated.yaml` is where each backend expands a case's `role` (and `audience`) into rules. Role cases therefore follow product role changes.
- `scripts/audit/tier-parity/tier-parity.ts` is a graph neighbour. Its exact interaction is not visible in this file's content.
- `shared/cases/crypto.cases.yaml` and `shared/cases/env-booleans.cases.yaml` are sibling shared case files for other concerns. They are not referenced from this file.

## Notes
- Role-based cases track the product when a role changes. Raw `permissions` cases pin one specific rule.
- Comments in the file call out that no shipped role holds exactly the `Locale` plus `Translation` rule set, because `translator` was folded into `editor`. Those raw-permission cases cover the rules themselves, which keeps a words-only role expressible.
- A `null` caller `id` models a guest.
- Edits must keep the file identical in both repositories.
