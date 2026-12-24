---
source: src/kernel/ability.ts
source_sha256: 21bb8e6fa4c9671eef2ea7a7f28c31ed8801a08c05a36d5d91f91e56f9b8f853
context_sha256: b3f34b595f06147809e3e7c8ade36f51d14cb187058e00a76f7655407f9496f0
generated_at: 2026-12-24T04:24:25.650536+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/ability.ts

## Purpose
Turns a resolved `Caller` into a CASL `Ability`, which is the object every authorization question is asked of. The ability is built per request from the declared rules the caller's role holds, plus the conditions those rules carry. CASL is used because its rules compile into database queries and can be packed for the browser. The rule keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads.

## Key elements
- `Ability`: type alias for `MongoAbility`.
- `buildAbility(caller)`: builds the ability.
  - It emits `can(action, subject, {...conditions, ...tenancy})` for each effective rule, and again for each action in `IMPLIED_ACTIONS[rule.action]`.
  - `tenantId` is added for tenant-scope callers, taken from the caller and never from the keys file.
  - The system actor's rules carry no conditions.
  - It never emits `can('manage', …)`.
- `holds(caller, action, subject)`: route-guard check for whether the caller holds a literal rule for the action on the subject. A plain action also counts as held if a rule implying it is held (`readAll` or `write` for `read`). It ignores conditions.
- `holdsSet(caller, setName)`: true if the caller holds every rule in a `PERMISSION_SETS` entry. Unrestricted callers hold every set, and an unknown set name returns `false`.
- `heldRules(caller)`: returns the set of rule ids the caller effectively holds.
- `permitsOnRows(caller, subjectName, actions)`: builds the ability once and returns a function from a row to a `{action: boolean}` record. It tags the row via CASL `subject()` with the caller's `tenantId`.
- `mayHoldOnCredential(id, kind, caller)`: checks whether a credential of the given kind may be created holding a rule. The rule must be declared, tenant-scope, have no `stepUp`, not be excluded for that kind via `credential`, and be held by the creator.
- Internal helpers:
  - `resolveConditions`: substitutes `$caller.<field>` placeholders.
  - `effectiveRules`: keeps only the caller's rules whose scope matches the caller's scope.
  - `IMPLIED_BY`: inverse map of `IMPLIED_ACTIONS`, built at module load.

## Relationships
- Imports rule data and helpers from `src/kernel/permissions.ts`: `findRule`, `isRuleId`, `ruleId`, `IMPLIED_ACTIONS`, `PERMISSION_SETS`, and the related types.
- Imports the `Caller` type from `@types` (`src/types`) and `BearerCredentialKind` from `src/kernel/authentication.ts`.
- `src/kernel/access/query.ts` compiles the read filter. This file's comments tie it to the fail-closed behavior and the `userId` coercion.
- `src/kernel/middlewares/authorizations.ts`, `src/kernel/staff-read.ts` and `src/modules/notes/services/actions.ts` sit next to this file in the dependency graph. Their specific usage is not visible in this file.
- `scripts/docs/generate-role-matrix.ts` reads the held rules (`heldRules`), according to the comment on that function.
- Tests cover it: `tests/unit/kernel/ability-rows.test.ts`, the authorization contract and conformance tests, and the permission-vocabulary test.

## Notes
- **Fail closed:** if a `$caller.<field>` placeholder resolves to `undefined`, `null` or `''`, the rule is dropped. Emitting it would turn a missing id into `{ userId: null }`, which matches every unowned row.
- **Scope filtering:** rules from the other scope are discarded, so a role seeded with them is inert.
- **System actor:** it has the literal id `'system'`, so own-rows conditions are skipped for it. Administrators are not exempt from conditions, because they hold the own-rows rules too.
- **No `manage`:** `AuditLog` declares only a read key, so even `admin` cannot write to it.
- **`read` vs `readAll`:** these are separate rules. `holds` is meant to be called with the staff action (`readAll`) for staff doors, because every signed-in account holds plain `read`.
- **`holds` ignores conditions:** row filtering is the job of the read query (`src/kernel/access/query.ts`) and of `permitsOnRows`.
