---
source: src/kernel/ability.ts
source_sha256: 21bb8e6fa4c9671eef2ea7a7f28c31ed8801a08c05a36d5d91f91e56f9b8f853
context_sha256: c4aaec448ecb483792e8f71c0a21edcf527bde0fc25551af4f6e3ffdd5fb78ec
generated_at: 2026-12-24T23:47:19.241745+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/ability.ts

## Purpose
Turns a resolved `Caller` into a CASL `Ability`, built per request from the rules the caller's role holds and the conditions those rules carry. CASL is used because its rules compile into database queries and can be packed for the browser. The rule keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads.

## Key elements
- `Ability`: type alias for `MongoAbility`.
- `buildAbility(caller)`: emits one `can(action, subject, conditions)` per effective rule, and also per action that rule implies (`IMPLIED_ACTIONS`). Tenant-scope rules get `tenantId` from the caller. The system actor's rules carry no conditions. A rule whose conditions can't be resolved is dropped.
- `holds(caller, action, subject)`: the route-guard question. It checks the literal rule ids held, not CASL's collapsed `can`, and ignores conditions. A plain action is also answered by the staff action that implies it (via the `IMPLIED_BY` inverse map).
- `holdsSet(caller, setName)`: true if the caller holds every rule in a named permission set. Unrestricted callers hold every set, and an unknown set name is held by nobody.
- `heldRules(caller)`: the set of effective rule ids the caller holds.
- `permitsOnRows(caller, subjectName, actions)`: builds the ability once and returns a per-row function giving a boolean for each action. It tags the row with the subject type and the caller's `tenantId`.
- `mayHoldOnCredential(id, kind, caller)`: decides whether a credential of a given kind may be created holding a rule. The rule must be declared and tenant-scope. It must have no `stepUp`. It must not be marked `credential: false` or `notFor` that kind. The creator must hold it.
- Internal helpers: `resolveConditions` (substitutes `$caller.<field>` placeholders) and `effectiveRules` (keeps only rules whose scope matches the caller's scope).

## Relationships
- Depends on `@kernel/permissions` (`src/kernel/permissions.ts`) for `findRule`, `isRuleId`, `ruleId`, `IMPLIED_ACTIONS`, `PERMISSION_SETS` and the rule and subject types. It imports the `BearerCredentialKind` type from `@kernel/authentication` (`src/kernel/authentication.ts`).
- Its docs refer to `src/kernel/access/query.ts`. That file compiles filters from the ability and applies the same fail-closed direction and `userId` coercion.
- Its consumers include `src/kernel/middlewares/authorizations.ts` and `src/kernel/staff-read.ts`. Module services also use it: `access` grants and protection, `account/session/account-view`, `api-keys` (actions, services, owner-changes), `locales/actions` and `notes/actions`. `scripts/docs/generate-role-matrix.ts` reads `heldRules`, and `scripts/contracts/permission-security.ts` is also a neighbor.

## Notes
- Placeholder resolution fails closed. A missing, null or empty `$caller.<field>` drops the rule, because `{ userId: null }` would match every unowned row.
- `can('manage', …)` is never emitted. Every rule uses a declared rule's own action and subject, so nothing is granted that isn't declared. For example, `AuditLog` has only a read key, so even `admin` cannot write it.
- The system actor's id is the literal `'system'`, so own-row conditions are skipped for it. Administrators are not exempt: they hold own-rows rules with conditions like anyone else.
- Rules from the other scope are dropped in `effectiveRules`, so a role seeded with them is inert.
- Use `holds` for guards and `permitsOnRows` or the compiled query filter for row-level decisions. Staff actions (`readAll`) and plain actions (`read`) are separate rules.
