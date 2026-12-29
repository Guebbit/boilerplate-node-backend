---
source: src/kernel/ability.ts
source_sha256: 21f3a7482eef0b6144558698e686f7f7d87d72778d10648744ee6ccc3f3d619c
context_sha256: c4aaec448ecb483792e8f71c0a21edcf527bde0fc25551af4f6e3ffdd5fb78ec
generated_at: 2026-12-29T06:13:11.255917+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/ability.ts

## Purpose
Turns a resolved `Caller` into a CASL `Ability`, built per request from the declared rules the caller's role holds and the conditions those rules carry. It also provides the rule-level questions (route guards, per-row checks, credential creation) that the rest of the app asks. The rule keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads.

## Key elements
- `Ability` — type alias for `MongoAbility`.
- `buildAbility(caller)` — builds the ability from the caller's effective rules.
  - Tenant-scope rules get `tenantId` from the caller, never from a request parameter or the keys file.
  - Each rule's action also emits the actions it implies (`IMPLIED_ACTIONS`). For example, `readAll` and `write` also answer `read`.
  - The SYSTEM actor (`caller.system`) gets no conditions beyond the tenant.
  - It never emits `can('manage', …)`.
- `holds(caller, action, subject)` — route-guard check. It asks whether the caller holds the literal rule for `action` on `subject`, or a rule that implies it. It ignores conditions.
- `holdsSet(caller, setName)` — true if the caller holds every rule in a `PERMISSION_SETS` entry. Unrestricted callers hold every set, and an unknown set name is held by nobody.
- `heldRules(caller)` — returns the set of literal rule ids the caller effectively holds.
- `permitsOnRows(caller, subjectName, actions)` — builds the ability once and returns a function from a row to `{ action: boolean }`. It uses CASL's `subject()` and sets `tenantId` from the caller.
- `mayHoldOnCredential(id, kind, caller)` — decides whether a credential of a given kind may be created with a rule. The rule must be declared and in tenant scope, have no `stepUp` tier, not be marked off for that credential kind, and be held by the creator.
- Internal helpers:
  - `resolveConditions` substitutes `$caller.<field>` placeholders.
  - `effectiveRules` keeps only rules whose scope matches the caller's scope.
  - `IMPLIED_BY` is the inverse of `IMPLIED_ACTIONS`, built once at module load.

## Relationships
- Depends on `@kernel/permissions` for `findRule`, `isRuleId`, `ruleId`, `IMPLIED_ACTIONS`, `PERMISSION_SETS` and the rule and subject types. It also uses `BearerCredentialKind` from `@kernel/authentication`, and the `Caller` type from `@types`.
- `src/kernel/access/query.ts` is the read-side counterpart. It compiles the ability's conditions into a DB filter, and the comments tie its empty-filter handling and `userId` coercion to the fail-closed choices here.
- `src/kernel/middlewares/authorizations.ts` and the other kernel and module files that appear as neighbors (access grants/protection, account view, notes and locales actions, API-key services) are the consumers of these checks. The visible code only shows that `holds`, `permitsOnRows` and `mayHoldOnCredential` are meant for route guards, per-row decisions and credential creation, not which neighbor calls which.
- `scripts/docs/generate-role-matrix.ts` reads `heldRules` to generate role-matrix docs. `scripts/contracts/permission-security.ts` is a neighbor, but the file doesn't say how it uses this one.

## Notes
- Fail-closed: an unresolved `$caller.*` placeholder (missing, null or empty) drops the whole rule, so a missing id can't become `{ userId: null }` and match unowned rows.
- Rules from the other scope are dropped in `effectiveRules`, so a role seeded with the wrong scope is inert.
- `read` means own rows and `readAll` means all rows. They are separate rules on the same subject, and `admin` lists each tenant set by name like any other role. Route guards must therefore ask for the staff action, because every signed-in account holds the plain one.
- `holds` deliberately ignores conditions, since row filtering belongs to the read (`access/query.ts`).
