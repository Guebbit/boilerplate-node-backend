---
source: src/kernel/ability.ts
source_sha256: 66180e93e5970ca25d634b164cb1af9a9933c39a09debb7ec82b48299297eb2f
context_sha256: 22b1685c09551dc98190e7fbe5c4e8e18347049f8361aa7c3aae116848c2ca24
generated_at: 2026-12-14T08:06:59.611443+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/ability.ts

## Purpose
Builds the per-request CASL `Ability` from a resolved `Caller`: the rules their role holds, plus the conditions those rules carry. It is the single object authorization questions are asked of. Rules compile into DB queries and can be packed for the browser. The keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads.

## Key elements
- `Ability` — type alias for `MongoAbility`.
- `buildAbility(caller)` — emits one `can(action, subject, conditions)` per effective declared rule. Each rule also gets the plain actions it implies (`IMPLIED_ACTIONS`, e.g. `display` also answers `read`).
  - Tenant-scope rules always get `tenantId` from the caller.
  - The system actor's rules carry no conditions.
  - `can('manage', …)` is never emitted.
- `holds(caller, action, subject)` — the route-guard question: does the caller hold a rule for this action on this subject? It checks the literal held rule ids. A plain action is also answered by a staff action that implies it, using the inverse map `IMPLIED_BY`.
- `holdsSet(caller, setName)` — true if the caller holds every rule in a named `PERMISSION_SETS` entry. `caller.unrestricted` holds every set. An unknown set name returns `false`.
- `heldRules(caller)` — the `ReadonlySet` of held rule ids. It tells `read:Note` apart from `display:Note`, and the role-matrix docs generator reads it.
- `permitsOnRows(caller, subjectName, actions)` — builds the ability once and returns a function from a row to a `Record<action, boolean>`. Rows are tagged with `subject()` and the caller's `tenantId`.
- Internal: `resolveConditions` substitutes `$caller.<field>` placeholders. `effectiveRules` keeps only rules whose `scope` matches the caller's scope.

## Relationships
- `@kernel/permissions` (`src/kernel/permissions.ts`) supplies the declared rules and vocabulary used here: `findRule`, `isRuleId`, `ruleId`, `IMPLIED_ACTIONS`, `PERMISSION_SETS` and the related types.
- `@types` (`src/types/auth-context.ts`, `src/types/index.ts`) supplies `Caller`.
- `src/kernel/access/query.ts` is the read-side counterpart. Its empty-filter fail-closed behaviour and its `userId` coercion are referenced in the comments here. Its filters are compiled from the abilities built here.
- `scripts/docs/generate-role-matrix.ts` reads `heldRules`.
- `src/kernel/middlewares/authorizations.ts` and the route guards are the likely consumers of `holds`/`holdsSet`. `src/kernel/staff-read.ts` and `src/modules/notes/services/actions.ts` are also neighbors. Only the file's own comments confirm the guard and per-row usage.
- The listed tests and `scripts/contracts/permission-security.ts` exercise this model. They include the authorization contract and conformance tests, the permission-vocabulary test and `ability-rows.test.ts`.

## Notes
- **Fail closed:** a `$caller.*` placeholder that resolves to `undefined`, `null` or `''` makes `resolveConditions` return `undefined`, and `buildAbility` drops the rule. Otherwise `{ userId: null }` would match every unowned row.
- **Read semantics:** `read` means own rows and `display` means all rows. `admin` gets no shortcut and holds every tenant set by name.
- **No `manage` grant:** `AuditLog` declares only a read key, so even `admin` cannot write to it.
- **Scope inertness:** rules from the other scope are dropped, so a role seeded with them is inert.
- **System actor:** its id is the literal `'system'`, which would otherwise be baked into a Mongo filter as an ObjectId. Hence its rules are unconditional. An administrator is not exempt from conditions on own-rows rules.
- **`holds` vs CASL:** `holds` deliberately reads rule ids rather than CASL's collapsed `can(action, subject)`. Every signed-in account holds the plain `read` rule, so asking for the staff action is what stops anyone walking through a staff door.
- **`tenantId` in `permitsOnRows`:** it always comes from the caller, never from the row.
