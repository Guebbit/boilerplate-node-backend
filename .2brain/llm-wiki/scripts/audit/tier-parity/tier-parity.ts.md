---
source: scripts/audit/tier-parity/tier-parity.ts
source_sha256: 7d870e08f32940c6a68456215e6cf2e7cf051ed37d29b23274b483f18b7ef081
context_sha256: b818d67b7a64b4eeae12efb87667e0d89d3a6c30fcd74480ae376feec805c163
generated_at: 2026-12-19T06:02:05.175662+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/tier-parity/tier-parity.ts

## Purpose
Checks that the files outside `src/modules/` are the same on every fork tier, except for differences that a tier-parity config file names with a reason. It only reports. It never edits a branch. It is run by `npm run audit:tier-parity` and cited by the ddd-drift audit. The file notes that the paired frontend carries a byte-identical copy.

## Key elements
- `configSchema` / `TierParityConfig`: a zod schema and its inferred type for the tier-parity config file (YAML).
  - `tiers`: at least two entries, each with a `name` and a `ref` (the branch), in merge-forward order.
  - `counted`: path prefixes that differ by design. They are counted but not listed.
  - `allowed`: entries with `between` (a pair of tier names), `path` (a file, or a folder ending in `/`) and a non-empty `reason`.
- `PairReport`: the result for one pair of neighbouring tiers. Its fields are `from`, `to`, `counted`, `allowed` (path plus reason), `unexplained` (the findings) and `staleEntries`.
- `loadConfig(file)`: reads and parses the YAML at the given path and validates it with zod. It throws a `ZodError` on a schema mismatch.
- `differingFiles(repo, from, to)`: runs `git diff --name-only -z --no-renames from to -- . ':!src/modules'` with `execFileSync`. It returns sorted repo-relative paths. A rename shows up as a delete plus an add.
- `covers(entry, file)`: an internal helper. A trailing `/` makes the entry a folder prefix. Otherwise it needs an exact path match.
- `tierParity(repo, config)`: compares each tier with the one before it and returns one `PairReport` per pair.
  - It first removes files under `counted` prefixes.
  - It then matches the rest against the `allowed` entries for that exact pair.
  - Files no entry explains become `unexplained`.
  - Allowed entries that match no differing file become `staleEntries`.
- `formatReport(reports)`: renders the reports as Markdown. Each pair gets a `## from → to` section. It lists the unexplained files, the allowed count, the counted count and any stale entries.

## Relationships
- `scripts/git-base.ts`: provides `gitEnvironment()`, which is passed as the `env` of the git subprocess.
- `scripts/audit/tier-parity/run-tier-parity.ts` and `tests/unit/scripts/audit/tier-parity.test.ts`: the module's exports are public. The runner and the test are the likely consumers, but their contents are not visible here.
- `docs/understand/branches-and-forks.md`: the other neighbours are not imported. The repo's tier and fork layout is likely documented there.

## Notes
- The diff excludes `src/modules/`. `counted` prefixes then hide further paths from the listing but still add to `counted`.
- `allowed` entries apply only to the pair whose `between` equals `[previous.name, tier.name]`. Pairs are always adjacent tiers in list order.
- `maxBuffer` is 256 MiB for the git output.
- A stale entry means the allow-list no longer matches any difference, so it can be deleted.
