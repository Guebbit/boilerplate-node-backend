---
source: scripts/docs/generate-role-matrix.ts
source_sha256: a8fa2cb292e7c06841f761b26e9c0ee2d9636fb2bed1a6731342ac4b8dc2569a
context_sha256: 9af26407e13fef3ba2ae6d7296a9bff5ba48d13cdc17b8e6ed7c85096914680c
generated_at: 2026-12-24T23:32:27.386558+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-role-matrix.ts

## Purpose
A `tsx` script that generates the *effective* role matrix in `docs/understand/authorization.md`. It also generates the "who can do what" table on each module's docs page. The tables sit between marker comments, and the prose around them is left alone. A `--check` flag reports drift instead of rewriting, and `complete` runs it. The tables answer which rules a role actually holds. A reader can't derive that reliably by hand: `admin` holds many sets, and every signed-in caller is also a customer. What a role *declares* stays in hand-written prose, taken from `authorization-roles.generated.yaml`.

## Key elements
- `checkOnly`: set from `hasFlag('check')`.
- `PAGE`, `START`, `END`: the authorization page and its `<!-- role-matrix:start/end -->` markers.
- `MODULE_START`, `MODULE_END`: the `<!-- permissions:start/end -->` markers used on module pages.
- `Persona` and `personas`: the table rows.
  - They are the audience names (`guest`, `unverified`, and so on), followed by the staff preset roles. Each preset role is a `customer`-audience, verified caller.
  - The `system` role is excluded because its row would repeat `admin`'s.
- `modules`: every module that declares a permission rule, in declaration order. These are the table columns.
- `callerFor(persona)`: builds a `Caller` with `keysInScope` and `assembleCaller`. It does not use `callerInScope`, because that needs an `AuthContext`.
- `codes`, `heldActions`, `cell`: one-letter action codes (`r c u d x s o`). A held action also counts for the actions it implies (`IMPLIED_ACTIONS`).
  - UPPERCASE means a rule with no condition.
  - Lowercase means a condition narrows it.
  - `—` means nothing.
- `legend()`: a key that names only the codes and actions that actually appear in the table.
- `effectiveTable()` and `body()`: the role × module table, plus its legend and closing prose.
- `pageOf(module)`: maps a module to its docs page name under `docs/modules/`. `core` maps to `locales`.
- `modulesByPage()`: groups modules by the page that documents them.
- `STEP_UP_MARKS` and `ruleCell(rule, caller)`: a per-rule cell. `✅` means held, `own` means the condition pins it to `$caller`, and `⚡c` or `⚡s` marks a critical or sensitive step-up.
- `moduleBody(pageModules)`: a per-rule table with these columns:
  - The rule id.
  - The sets that bundle it.
  - One column per persona.
  - A Credential column, which shows `not <kinds>` from `credential.notFor` and is `—` when the rule can't be held.
  - The rule description.

## Relationships
- `@kernel/permissions` supplies `AUDIENCE_NAMES`, `IMPLIED_ACTIONS`, `PERMISSION_RULES`, `PERMISSION_SETS`, `PRESET_ROLES`, `assembleCaller` and `keysInScope`.
- `@kernel/ability` supplies `heldRules`. Every "does this role hold this rule" answer goes through it, so the script doesn't re-expand sets itself.
- `./marker-block` supplies `applyMarkerBlocks`, which rewrites the marked blocks.
- `../cli` supplies `hasFlag`.
- `../fail-script` supplies `failScript`.
- `../modules-on-disk` supplies `REPO_ROOT`.

## Notes
- The script reads the live permission definitions, so the docs follow the code. `--check` in `complete` catches stale tables.
- `callerFor` uses the placeholder id `'generated'` and never builds a `system` caller. The guest persona gets a `null` user, and platform scope gets a `null` tenant.
- The `holdable` test in `moduleBody` is `rule.scope === 'tenant' && rule.stepUp === undefined`. Rules that fail it show `—` in the Credential column.
- Only the first part of the file was visible, so how `applyMarkerBlocks` and `failScript` are finally called isn't documented here.
