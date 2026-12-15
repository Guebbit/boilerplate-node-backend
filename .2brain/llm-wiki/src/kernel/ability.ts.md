---
source: src/kernel/ability.ts
source_sha256: 66180e93e5970ca25d634b164cb1af9a9933c39a09debb7ec82b48299297eb2f
context_sha256: b431ffbed1a70f908394866e92d195e6039568f1945a20950bb4dc55e0ce1556
generated_at: 2026-12-14T11:02:13.383730+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/ability.ts

## Purpose
Builds the CASL `Ability` that every authorization question is asked of, per request, from the rules a resolved `Caller`'s role holds. CASL is used because its rules compile into database queries (restriction rides in the read) and can be packed for the browser. Rule keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads identically.

## Key elements
- `Ability` (type): alias for `MongoAbility`.
- `buildAbility(caller)`: emits one `can(action, subject, conditions)` per effective declared rule, plus one for each action it implies (`IMPLIED_ACTIONS`, e.g. `display` also answers `read`). Tenant-scope rules get `tenantId` from the caller. The system actor's rules carry no conditions. Rules whose placeholders can't resolve are dropped.
- `holds(caller, action, subject)`: route-guard question: does the caller hold the literal rule for `action` on `subject`? A plain action is also answered by any staff action that implies it (via the internal `IMPLIED_BY` inverse map).
- `holdsSet(caller, setName)`: does the caller hold every rule in a named `PERMISSION_SETS` entry? Unrestricted callers hold all sets; unknown set names are held by nobody.
- `heldRules(caller)`: the set of rule ids the caller effectively holds. It is used to tell `read:Note` from `display:Note`, and by the role-matrix docs generator.
- `permitsOnRows(caller, subjectName, actions)`: builds the ability once and returns a function mapping a row to a `{action: boolean}` record, using CASL `subject()` tagging with the caller's `tenantId`.
- Internal: `resolveConditions` (substitutes `$caller.<field>` placeholders) and `effectiveRules` (filters the caller's permissions to declared rules in the caller's own scope).

## Relationships
- Imports from `src/kernel/permissions.ts`: `findRule`, `isRuleId`, `ruleId`, `IMPLIED_ACTIONS`, `PERMISSION_SETS`, and the rule and subject types.
- `src/kernel/access/query.ts` is the read-side counterpart. Its empty-filter fail-closed behavior and its `userId` coercion are referenced by comments here, and it compiles filters from this ability.
- `scripts/docs/generate-role-matrix.ts` reads `heldRules`.
- The other listed neighbors (`src/kernel/middlewares/authorizations.ts`, `src/kernel/staff-read.ts`, the access, api-keys, locales, notes, users and account-view modules, and `scripts/contracts/permission-security.ts`) are graph neighbors. The file itself shows no specifics about how they use it beyond the route-guard, per-row and read-filter roles described above.

## Notes
- **Fail closed:** an unresolved placeholder (e.g. a caller with no id) drops the rule rather than emitting `{ userId: null }`, which would match every unowned row.
- **No `manage`:** `can('manage', …)` is never emitted, since in CASL it means "any action". `AuditLog` declares only a read key, so even `admin` cannot write it.
- **Scope isolation:** rules from the other scope are dropped, so a role seeded with them is inert.
- **`read` vs `display`:** `read` means own rows and `display` means every row. Even `admin` lists tenant sets by name, with no shortcut to a wider read.
- **Why `holds` reads literal rules:** every signed-in account holds the plain own-rows rule. Asking CASL's collapsed `can` would let anyone through a staff door, so guards ask for the staff action.
- **System actor:** its id is the literal `'system'`, which is why it gets no conditions. Administrators are not exempt from conditions.
- **Tenant source:** `tenantId` is never taken from a request parameter or from the keys file.
- `heldRules` and `holds` are hoisted `const` arrow functions. They are only called after module load, so declaration order does not matter.
