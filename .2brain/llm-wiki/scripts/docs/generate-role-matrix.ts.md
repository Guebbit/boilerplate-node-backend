---
source: scripts/docs/generate-role-matrix.ts
source_sha256: abb14e6b5d3b12cd687bab474de4b682f8040343f5199ed76a06db5b4edb03bc
context_sha256: 1ef8ebc3d2b0e785a4ba21557f93bbb75e309c0d5649654a4ad7d1f8cf73d8b8
generated_at: 2026-12-29T05:06:46.256259+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-role-matrix.ts

## Purpose
A `tsx` script that generates the *effective* role matrix in `docs/understand/authorization.md`. It also generates the "who can do what" table on each module's own docs page. Output goes between marker comments, and the prose around the markers is left alone. With `--check` it reports drift instead of rewriting, which is what `complete` runs. Hand-derivation of these tables is unreliable, because `admin` holds many tenant sets by name and every signed-in caller is a customer first.

## Key elements
- `checkOnly`: true when the `--check` flag is passed (via `hasFlag`).
- `PAGE`, `START`/`END`: the authorization page and its `<!-- role-matrix:start/end -->` markers.
- `MODULE_START`/`MODULE_END`: the `<!-- permissions:start/end -->` markers used on module pages.
- `Persona` / `personas`: the table rows. They are the audience names (`guest`, `unverified`, `customer`, …) with no role, followed by every `PRESET_ROLES` entry except `system`. Staff rows are verified `customer` audience callers.
- `modules`: the distinct `module` values across `PERMISSION_RULES`, in declaration order. These are the matrix columns.
- `callerFor(persona)`: builds a `Caller` from `keysInScope` and `assembleCaller`. It uses a platform or tenant placement, and `null` as the user id for guests.
- `codes`: one-letter action codes (`r c u d x s o`).
- `heldActions(caller, module)`: the actions held in a module, taken from `heldRules`. It expands `IMPLIED_ACTIONS`. Each action is flagged "wide" if some rule for it has no `conditions`.
- `cell(caller, module)`: renders a cell. A wide action is UPPERCASE and a conditioned one is lowercase. Actions with no code are written out in full. `—` means nothing held.
- `legend()`: a key that lists only the codes and actions that actually appear in the table.
- `effectiveTable()` and `body()`: the Markdown table, plus the intro and closing prose, for the authorization page block.
- `pageOf(module)`: maps a module to its docs page name under `docs/modules/`. `core` maps to `notes`.
- `modulesByPage()`: groups modules by docs page.
- `ruleCell(rule, caller)`: per-rule cell. It shows `✅` when held, adds ` own` if the conditions reference `$caller`, and adds a step-up mark (` ⚡c` for critical, ` ⚡s` for sensitive). It shows `—` when the rule is not held.
- `moduleBody(pageModules)`: a per-rule table with these columns: rule id, bundling sets, one column per persona, a Credential column, and the description. The Credential column is `✅` only for tenant-scoped rules without step-up, with `not …` listing `credential.notFor` kinds. Otherwise it is `—`.

## Relationships
- `@kernel/permissions` (`src/kernel/permissions.ts`): the source of `PERMISSION_RULES`, `PERMISSION_SETS`, `PRESET_ROLES`, `AUDIENCE_NAMES`, `IMPLIED_ACTIONS`, `keysInScope` and `assembleCaller`.
- `@kernel/ability` (`src/kernel/ability.ts`): `heldRules` is the one place that answers "what may this role do". The script deliberately does not re-expand permission sets itself.
- `./marker-block`: `applyMarkerBlocks` rewrites content between marker pairs.
- `../cli`: provides `hasFlag`.
- `../fail-script`: provides `failScript`.
- `../modules-on-disk`: provides `REPO_ROOT`.
- `@types` (`src/types`): provides the `AuthorizationScope` and `Caller` types.

## Notes
- The script does not use `callerInScope`, because that needs an `AuthContext` and there is no request here. Both read `keysInScope`, so their `permissions` agree.
- `system` is left out of the personas because it is just `admin`'s permission list under an alias, and operators never assign it.
- Only generated tables appear. What a role declares is hand-written prose taken from `authorization-roles.generated.yaml`.
- The part of the file that applies the markers to disk (using `applyMarkerBlocks`, `PAGE`, `checkOnly` and `failScript`) is not in the visible portion, so its exact behaviour is not documented here.
