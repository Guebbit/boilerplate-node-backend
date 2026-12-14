---
source: scripts/docs/generate-role-matrix.ts
source_sha256: d50a68bdeb15df5a0d2f73a57bb6a10c40392606bee3f5287c6003d3528f4f39
context_sha256: b100364c00080797a234fe6faacb38426f0df0a8847e917bda46a951e7999a40
generated_at: 2026-12-14T07:17:34.711140+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-role-matrix.ts

## Purpose
A `tsx` script that generates the effective role matrix in `docs/understand/authorization.md`, showing which rules each role actually holds per module. It also generates a "who can do what" table on each module's docs page. Generated blocks sit between marker comments and the surrounding prose is left alone. `--check` reports drift instead of rewriting, and `complete` runs it. The tables exist because they can't be reliably derived by hand: `admin` holds many named tenant sets, and every signed-in caller is a customer first.

## Key elements
- `checkOnly`: true when the `--check` flag is passed (via `hasFlag`).
- `PAGE`, `START`/`END`: the authorization page and its `role-matrix` markers. `MODULE_START`/`MODULE_END` are the `permissions` markers used on module pages.
- `Persona`: one table row, made of a name, scope, stored staff role (or `null`) and audience.
- `personas`: the audience roles (`AUDIENCE_NAMES`, including `guest` and `unverified` as a baseline), then each `PRESET_ROLES` entry as a verified `customer`-audience account. The `system` preset is excluded because it is an alias of `admin`'s list and is not operator-assignable.
- `modules`: the distinct modules declared in `PERMISSION_RULES`, in declaration order. They become the table columns.
- `callerFor(persona)`: builds a `Caller` from `keysInScope` and `assembleCaller`. It does not use `callerInScope`, because that needs an `AuthContext`. It never produces a `system` caller.
- `codes`: one-letter action codes (r, c, u, d, x, s, o). Actions without a code are written out in full.
- `heldActions(caller, module)`: the actions held in a module, taken from `heldRules`. Each action is flagged "wide" when a rule has no conditions, and `IMPLIED_ACTIONS` are added (for example, `display` brings `read`).
- `cell`: renders a matrix cell. UPPERCASE means unconditioned, lowercase means narrowed by a condition, and `—` means nothing.
- `legend()`: builds a key that names only the codes and actions that actually appear.
- `effectiveTable()` and `body()`: build the role-by-module matrix and the full block with its prose.
- `pageOf(module)`: maps a module to its docs page under `docs/modules/`. `core` maps to `notes`.
- `modulesByPage()`: groups modules by their docs page.
- `STEP_UP_MARKS` and `ruleCell(rule, caller)`: render a per-rule cell. `✅` means held, `own` means a `$caller` condition appears in the rule's conditions, and `⚡c`/`⚡s` mark critical or sensitive step-up.
- `moduleBody(pageModules)`: builds the per-rule table with these columns:
  - rule id
  - the sets that contain it
  - one column per persona
  - whether an API key can be minted with the rule
  - the rule's description

## Relationships
- `@kernel/permissions` is the data source: `PERMISSION_RULES`, `PERMISSION_SETS`, `PRESET_ROLES`, `AUDIENCE_NAMES`, `IMPLIED_ACTIONS`, `keysInScope` and `assembleCaller`.
- `@kernel/ability` supplies `heldRules`. It is the single expander of "what may this role do", and the script deliberately does not re-expand sets itself.
- `./marker-block` provides `applyMarkerBlocks`, which rewrites the marker blocks in place.
- `../cli` provides `hasFlag`.
- `../fail-script` provides `failScript`.
- `../modules-on-disk` provides `REPO_ROOT`.
- `@types` provides the `AuthorizationScope` and `Caller` types.

## Notes
- The page text says this script follows the same shape as `generate-module-graph.ts`.
- The role-set definitions come from `shared/rules/authorization-roles.generated.yaml`. The script generates no table of what a role declares. That part is hand-written prose from the file's own `title` and `description`.
- `operator` is described as outside the tenant, so its row is empty for tenant modules.
- Step-up rules never count as credential-mintable. Credential is shown only for tenant-scoped rules without step-up and without `credential: false`.
