---
source: scripts/docs/generate-role-matrix.ts
source_sha256: 9f42fbb95ed1442b8f4f025c2c411d88e4f7caf3046d57a6b99f0e567033f5c9
context_sha256: 9af26407e13fef3ba2ae6d7296a9bff5ba48d13cdc17b8e6ed7c85096914680c
generated_at: 2026-12-14T10:07:14.121707+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-role-matrix.ts

## Purpose
A `tsx` script that generates the effective role matrix in `docs/understand/authorization.md`, plus a "who can do what" rule table on each module's docs page. It writes between marker comments and leaves the surrounding prose alone. With `--check` it reports drift instead of rewriting, which is what `complete` runs. Both tables are generated because they answer "what may this role actually do". That is hard to derive by hand, since `admin` holds many tenant sets and every signed-in caller is a customer first.

## Key elements
- `checkOnly`: set from `hasFlag('check')`.
- `PAGE`, `START`/`END`: the authorization page and its `<!-- role-matrix:start/end -->` markers.
- `MODULE_START`/`MODULE_END`: the `<!-- permissions:start/end -->` markers on module pages.
- `Persona` and `personas`: the table rows.
  - All `AUDIENCE_NAMES` (including `guest` and `unverified`, as a baseline).
  - Plus every `PRESET_ROLES` entry except `system`, each as a `customer`-audience caller.
- `modules`: the distinct `module` values in `PERMISSION_RULES`, in declaration order. These are the matrix columns.
- `callerFor(persona)`: builds a `Caller` using `keysInScope` and `assembleCaller`. It does not use `callerInScope`, which needs an `AuthContext`.
- `codes`: one-letter action codes (`r c u d x s o`). Actions without a code are written out in full.
- `heldActions(caller, module)`: uses `heldRules` to find the actions held in a module. Each action maps to whether an unconditional rule grants it. Actions in `IMPLIED_ACTIONS` also count (e.g. `display` brings `read`).
- `cell`: renders a matrix cell. Uppercase means an unconditional rule, lowercase means a condition narrows it, and `—` means nothing.
- `legend`: lists only the codes and actions that actually appear in the table.
- `effectiveTable` and `body`: build the role × module table, legend and closing prose that go between the markers.
- `pageOf(module)`: maps a module to its docs page name under `docs/modules/`. `core` maps to `locales`.
- `modulesByPage`: groups modules by docs page.
- `ruleCell(rule, caller)`: renders a per-rule cell. `✅` means held, `own` means a condition references `$caller`, and `⚡c`/`⚡s` mark the critical or sensitive step-up tier.
- `moduleBody(pageModules)`: builds the per-module table. It has one row per rule with the sets that bundle it, a column per persona, a "Credential" column, and the rule description. The Credential column is `✅` when the rule is tenant-scoped, has no step-up, and does not set `credential: false`.

## Relationships
- `@kernel/permissions` supplies the data (`PERMISSION_RULES`, `PERMISSION_SETS`, `PRESET_ROLES`, `AUDIENCE_NAMES`, `IMPLIED_ACTIONS`) and the functions `keysInScope` and `assembleCaller`.
- `@kernel/ability` supplies `heldRules`, the only expander of rule sets. The script deliberately does not re-expand sets itself.
- `./marker-block` supplies `applyMarkerBlocks`, which rewrites the marked regions in the pages.
- `../cli` supplies `hasFlag`, and `../fail-script` supplies `failScript`.
- `../modules-on-disk` supplies `REPO_ROOT`.
- The other neighbors (middlewares, controllers, image store, webhook delivery, live broker) are not referenced in the visible part of the file. They are most likely related through the rules and permissions the script documents.

## Notes
- `system` is excluded from the personas. It is `admin`'s permission list under an alias, and operators never assign it.
- `callerFor` builds callers with the placeholder id `'generated'`. `guest` gets no user id, and platform-scope personas get no tenant id.
- The role matrix page holds only generated tables. What a role declares is hand-written prose, taken from the titles and descriptions in `shared/rules/authorization-roles.generated.yaml`.
- The page-writing and `--check` logic (use of `applyMarkerBlocks`, `failScript`, `checkOnly`) lies beyond the visible portion of the file.
