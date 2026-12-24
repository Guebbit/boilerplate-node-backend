---
source: scripts/docs/generate-role-matrix.ts
source_sha256: ace8f818be69e1b63e938aed3598bceaa24babcc93cb32625a5fdbe0c4696f10
context_sha256: b100364c00080797a234fe6faacb38426f0df0a8847e917bda46a951e7999a40
generated_at: 2026-12-24T04:17:47.469844+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-role-matrix.ts

## Purpose
A `tsx` script that generates the effective role matrix in `docs/understand/authorization.md`. It also generates the "who can do what" table on each module's docs page. Both are written between marker comments, and the prose around them is left untouched. It answers "what may this role actually do" by asking the evaluator (`heldRules`) rather than re-expanding permission sets. Those answers can't be reliably worked out by hand. `admin` holds most tenant sets by name, and every signed-in caller is also a `customer`. With `--check` it reports drift instead of rewriting, and `complete` runs it that way.

## Key elements
- `checkOnly`: `hasFlag('check')`, which switches the script to drift-reporting.
- `PAGE`, `START`/`END`: the authorization page and its `<!-- role-matrix:start/end -->` markers.
- `MODULE_START`/`MODULE_END`: the `<!-- permissions:start/end -->` markers on module pages.
- `Persona` / `personas`: the table rows. These are every audience name (including `guest` and `unverified`, as the baseline), followed by every preset role except `system`. Preset roles are treated as verified `customer` audience.
- `modules`: the distinct `module` values of `PERMISSION_RULES`, in declaration order. They are the matrix columns.
- `callerFor(persona)`: builds a `Caller` through `keysInScope` and `assembleCaller`. It does not use `callerInScope`, because there is no request to build an `AuthContext` from.
- `codes` / `heldActions` / `cell`: render one cell. Each action is a one-letter code, UPPERCASE when a rule for it has no condition and lowercase when a condition narrows it. `—` means nothing. Actions without a code letter are written out in full. Implied actions from `IMPLIED_ACTIONS` also count.
- `legend()`: a key naming only the codes and actions that actually appear in the table.
- `effectiveTable()` / `body()`: the role × module table plus its legend and closing prose.
- `pageOf(module)`: maps a module to its docs page under `docs/modules/`. `core` maps to `notes`.
- `modulesByPage()`: groups modules by docs page.
- `ruleCell` / `moduleBody(pageModules)`: the per-module table. It has one row per rule, with the sets that bundle it and one column per persona. It also has a credential column and the rule description. Cells show `✅`, `own` when a condition references `$caller`, and `⚡c` or `⚡s` for critical or sensitive step-up.

## Relationships
- `@kernel/permissions` supplies `AUDIENCE_NAMES`, `PRESET_ROLES`, `PERMISSION_RULES`, `PERMISSION_SETS`, `IMPLIED_ACTIONS`, `keysInScope` and `assembleCaller`.
- `@kernel/ability` supplies `heldRules`, the single source of truth for what a caller holds.
- `./marker-block` supplies `applyMarkerBlocks`, which replaces the marked blocks.
- `../modules-on-disk` supplies `REPO_ROOT`.
- `../cli` supplies `hasFlag`.
- `../fail-script` supplies `failScript`.
- `@types` supplies the `AuthorizationScope` and `Caller` types.

## Notes
- `system` is excluded from personas on purpose. It is `admin`'s permission list under an alias, so its row would duplicate `admin`'s. It is also not a role an operator assigns.
- `callerFor` passes the placeholder value `'generated'` for the caller's two identifier arguments. It passes `null` for the first when the audience is `guest`, and for the second when the scope is `platform`. It never builds a `system` caller.
- Role definitions are deliberately not tabulated. They come from the YAML's own `title` and `description`, so the page has only generated tables.
- A rule is shown as `own` by checking whether its serialized conditions contain `$caller`. This is a string match, not a structural check.
- The credential cell is `—` for rules that are not tenant-scoped, rules with a step-up, and rules with `credential === false`. Otherwise it shows `✅`, plus `not <kinds>` when the rule lists `notFor`.
