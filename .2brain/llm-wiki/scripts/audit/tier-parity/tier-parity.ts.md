---
source: scripts/audit/tier-parity/tier-parity.ts
source_sha256: 7d870e08f32940c6a68456215e6cf2e7cf051ed37d29b23274b483f18b7ef081
context_sha256: 5ea4331b2cdd326408f01a1fad180265ae7cb46ed04baca7d345b445974bf8fc
generated_at: 2026-12-14T07:07:35.977705+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/tier-parity/tier-parity.ts

## Purpose
Report-only audit that checks the files outside `src/modules/` are the same on every fork tier, apart from differences `tier-parity.yaml` names with a reason. It compares neighbouring tier branches with `git diff` and sorts each differing file into counted, allowed, or unexplained. It never edits a branch. It is run by `npm run audit:tier-parity` and cited by the ddd-drift audit. The paired frontend carries a byte-identical copy of this file.

## Key elements
- `configSchema` / `TierParityConfig`: zod schema and inferred type for `tier-parity.yaml`.
  - `tiers`: at least two `{ name, ref }` entries, in merge-forward order.
  - `counted`: path prefixes that differ by design.
  - `allowed`: entries of `{ between: [from, to], path, reason }`, where `reason` must be non-empty and `path` is a file or a folder ending in `/`.
- `PairReport`: the result for one tier pair, with `from`, `to`, `counted` (a number), `allowed` (path plus reason), `unexplained` (the findings) and `staleEntries`.
- `loadConfig(file)`: reads and parses the YAML, then validates it. It throws a `ZodError` if the file does not match the schema.
- `differingFiles(repo, from, to)`: runs `git diff --name-only -z --no-renames` with the pathspec `:!src/modules`. It returns sorted repo-relative paths, and a rename shows up as a delete plus an add. It uses `gitEnvironment()` and a 256 MB `maxBuffer`.
- `covers(entry, file)`: private helper. An entry ending in `/` matches by prefix, and any other entry must match the file path exactly.
- `tierParity(repo, config)`: for each pair of neighbouring tiers it:
  - diffs the two refs;
  - counts files under a `counted` prefix, without listing them;
  - matches the remaining files against the `allowed` entries whose `between` equals that pair;
  - reports the leftovers as `unexplained`;
  - reports allow-list entries that match no differing file as `staleEntries`.
- `formatReport(reports)`: renders Markdown with one `## from → to` section per pair. Each section has the unexplained files, the allowed count, the counted count and any stale entries.

## Relationships
- `tier-parity.yaml`: the config this file loads and validates through `loadConfig`.
- `run-tier-parity.ts`: the runner for the `audit:tier-parity` script. It presumably calls `loadConfig`, `tierParity` and `formatReport`, but its source is not shown here.
- `scripts/git-base.ts`: provides `gitEnvironment()`, the environment passed to the `git` child process.
- `tests/unit/scripts/audit/tier-parity.test.ts`: the unit tests for this module.
- `scripts/audit/silent-failures/SKILL.md`: a graph neighbour, but this file shows no direct interaction with it.
- `shared/authorization-keys.generated.yaml`, `shared/cases/authorization.cases.yaml`, `src/infrastructure/adapters/cache.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts`: graph neighbours with no interaction visible in this file.

## Notes
- Tiers are compared pairwise in list order only (tier N-1 against tier N), not every tier against every other.
- `src/modules/` is excluded at the git level, so it never reaches the `counted` logic. `counted` covers other prefixes, which the report describes as "modules' docs, tests, images".
- An `allowed` entry applies only to the exact `[from, to]` pair named in `between`. Entries matching nothing are reported as stale, so the allow-list can't quietly rot.
- `differingFiles` throws if git cannot resolve a ref. All tier branches must exist in the repo.
