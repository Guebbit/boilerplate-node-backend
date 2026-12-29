---
source: src/kernel/ability.ts
source_sha256: 21f3a7482eef0b6144558698e686f7f7d87d72778d10648744ee6ccc3f3d619c
context_sha256: b3f34b595f06147809e3e7c8ade36f51d14cb187058e00a76f7655407f9496f0
generated_at: 2026-12-29T05:24:22.780495+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/ability.ts

## Purpose
Turns a resolved `Caller` into a per-request CASL `Ability`, the object every authorization question is asked of. Rules come from the caller's role and their conditions. CASL is used because its rules compile into database queries and can be packed for the browser. Rule keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads.

## Key elements
- **`Ability`**: type alias for `MongoAbility`.
- **`buildAbility(caller)`**: builds the ability from the caller's effective rules.
  - Tenant-scope rules always get `tenantId` from the caller, never from a request parameter or the keys file.
  - For the system actor (`caller.system`), conditions are empty, so only the tenant condition remains.
  - A rule whose `$caller.<field>` placeholder can't be resolved is skipped.
  - Each rule's action also grants the actions it implies (`IMPLIED_ACTIONS`, e.g. `readAll` also answers `read`), so one `accessibleBy` filter covers both.
  - It never emits `can('manage', …)`.
- **`holds(caller, action, subject)`**: the route-guard check. It looks only at the literal held rules and ignores conditions. A plain action also counts as held if a rule that implies it is held.
- **`holdsSet(caller, setName)`**: true if the caller holds every rule in a named `PERMISSION_SETS` entry. Unrestricted callers hold every set, and unknown set names are held by nobody.
- **`heldRules(caller)`**: the `ReadonlySet` of rule ids the caller effectively holds. It is the way to tell `read:Note` from `readAll:Note`, and the role-matrix docs generator reads it.
- **`permitsOnRows(caller, subjectName, actions)`**: builds the ability once and returns a function from a row to a boolean per action. It tags the row with its subject type and the caller's `tenantId`, so "own rows" stays defined only by the keys-file conditions.
- **`mayHoldOnCredential(id, kind, caller)`**: decides whether a credential of a given `BearerCredentialKind` may be created holding a rule. The rule must be declared, tenant-scope and have no `stepUp`. It must not be marked `credential: false` or `notFor` that kind. The creator must hold it themselves.
- Internal: `resolveConditions`, `effectiveRules`, and the `IMPLIED_BY` map (the inverse of `IMPLIED_ACTIONS`, built at module load).

## Relationships
- **`@kernel/permissions`**: supplies the declared-rule vocabulary this file consumes: `findRule`, `isRuleId`, `ruleId`, `IMPLIED_ACTIONS`, `PERMISSION_SETS` and the related types.
- **`@types` (`types/auth-context.ts`, `types/index.ts`)**: `Caller` is the input to everything here.
- **`@kernel/authentication`**: provides `BearerCredentialKind`, used by `mayHoldOnCredential`.
- **`src/kernel/access/query.ts`**: the query side. It compiles filters from the abilities built here and handles the fail-closed empty filter and the `userId` coercion that the comments refer to.
- **`src/kernel/middlewares/authorizations.ts`, `src/kernel/staff-read.ts`, `src/modules/notes/services/actions.ts`**: neighbors in the dependency graph. They are presumably the consumers of `holds`, `buildAbility` and `permitsOnRows`, but this file doesn't show it.
- **`scripts/docs/generate-role-matrix.ts`**: reads `heldRules`.
- **`scripts/contracts/permission-security.ts` and the authorization, permission-vocabulary and `ability-rows` tests**: contract and conformance checks over this behavior.

## Notes
- **Fail-closed:** a missing, null or empty placeholder value drops the rule. Emitting it would turn `{ userId: null }` into a filter that matches every unowned row.
- **Scope inertness:** `effectiveRules` keeps only rules whose scope matches `caller.scope`, so a role seeded with the other scope's rules is inert.
- **No `manage`:** this holds even for `admin`, who lists every tenant rule by name. A subject that declares only a read rule cannot be written even by admin.
- **`holds` and CASL:** `holds` deliberately does not use CASL's collapsed `can(action, subject)`. Asking for the staff action (`readAll`) is what keeps ordinary signed-in accounts, who all hold plain `read`, out of staff-only routes. Row filtering is left to `access/query.ts`.
- **Administrator conditions:** the administrator is not exempt from own-rows conditions. Only the system actor skips them, because its id is the literal string `'system'` and would be baked into a Mongo filter as if it were an ObjectId.
