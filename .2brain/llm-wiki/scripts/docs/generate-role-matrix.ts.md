---
source: scripts/docs/generate-role-matrix.ts
source_sha256: 3a3b6f7102d224e255cc8827e2a008d1eda882770fe6636b9ed16db06885e265
context_sha256: 7c82ec7f8142205d331dfef48a7c21581ce7777d4ba47563c65536e1b9b0b973
generated_at: 2026-12-29T05:53:09.094674+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-role-matrix.ts

## Purpose
A `tsx` script that generates the effective role matrix in `docs/understand/authorization.md`. It also generates a "who can do what" table on each module's docs page. It rewrites only the content between marker comments and leaves the surrounding prose alone. With `--check` it reports drift without writing, and `complete` runs it in that mode. The tables exist because the answer can't reliably be worked out by hand. `admin` holds most tenant sets by name, and every signed-in caller is a customer first.

## Key elements
- **`checkOnly`**: true when the `--check` flag is passed, via `hasFlag`.
- **`PAGE`, `START`/`END`**: the authorization page and its `<!-- role-matrix:start/end -->` markers.
- **`MODULE_START`/`MODULE_END`**: the `<!-- permissions:start/end -->` markers on module pages.
- **`Persona`, `personas`**: one table row each. Rows are the audience roles (`guest`, `unverified`, and so on), then the preset staff roles in declaration order as `customer`-audience callers. `system` is excluded because it duplicates `admin`.
- **`modules`**: the deduplicated modules that declare a rule, in declaration order. They are the table columns.
- **`callerFor(persona)`**: builds a `Caller` from `keysInScope` and `assembleCaller`. It uses a platform or tenant placement, and `guest` gets no account id. It skips `callerInScope` because that needs an `AuthContext`.
- **`codes`, `heldActions`, `cell`**: `heldActions` collects a caller's actions per module through `heldRules`, including actions implied via `IMPLIED_ACTIONS`. `cell` renders them as one-letter codes: UPPERCASE for unconditioned rules, lowercase for conditioned ones, and `—` for nothing. Actions with no code letter are written out in full.
- **`legend()`**: a key that lists only the codes and actions that actually appear in the table.
- **`effectiveTable()`, `body()`**: the role × module table, plus the legend and explanatory prose, as the block between the markers.
- **`pageOf`, `modulesByPage`**: map modules to pages under `docs/modules/`. `core` maps to `locales`.
- **`STEP_UP_MARKS`, `ruleCell`**: a cell for one rule and one persona. `✅` means held, `own` means a `$caller` condition, and `⚡c`/`⚡s` mark the critical or sensitive step-up tier.
- **`moduleBody(pageModules)`**: a per-rule table with these columns:
  - the rule id
  - the sets that bundle it
  - one column per persona
  - a credential column
  - the rule description

  The credential column shows `✅`, with a "not `…`" note when `credential.notFor` is set. It shows `—` for non-tenant rules, step-up rules, and rules with `credential === false`.

## Relationships
- `@kernel/permissions` is the data source. It supplies `AUDIENCE_NAMES`, `PRESET_ROLES`, `PERMISSION_RULES`, `PERMISSION_SETS`, `IMPLIED_ACTIONS`, `keysInScope` and `assembleCaller`.
- `@kernel/ability` supplies `heldRules`. Every "can this role do X" answer goes through it, so the script never re-expands the sets itself.
- `./marker-block` supplies `applyMarkerBlocks`, which is imported for the in-place marker rewriting. The part of the file that calls it is past the visible portion.
- `../modules-on-disk` supplies `REPO_ROOT`, used to locate the docs.
- `../cli` supplies `hasFlag`.
- `../fail-script` supplies `failScript`.
- `@types` supplies the `AuthorizationScope` and `Caller` types.
- The other listed neighbors are not referenced in the visible portion.

## Notes
- Both generated tables read from `heldRules`, so the docs follow the evaluator's behavior.
- Role descriptions are hand-written from `authorization-roles.generated.yaml`. This script generates only the effective tables.
- `callerFor` uses the placeholder tenant id `'generated'`. It never produces a `system` caller.
