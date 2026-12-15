---
source: scripts/audit/tier-parity/tier-parity.ts
source_sha256: 7d870e08f32940c6a68456215e6cf2e7cf051ed37d29b23274b483f18b7ef081
context_sha256: d4129ac2a95968d63d262e7f8bffd71cf175a1799bac4f116352dfbd3a910b03
generated_at: 2026-12-14T09:57:05.816618+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/tier-parity/tier-parity.ts

## Purpose
Checks that the files outside `src/modules/` are the same on every fork tier, apart from differences that a tier-parity config file names with a reason. It only reports: it lists what differs and never edits a branch. It is run by `npm run audit:tier-parity` and cited by the ddd-drift audit. The paired frontend carries a byte-identical copy of this file.

## Key elements
- `configSchema` / `TierParityConfig`: the zod schema for the tier-parity YAML config and its inferred type. It holds:
  - `tiers`: at least two entries, each with a `name` and a `ref` (branch), in merge-forward order.
  - `counted`: path prefixes that differ by design. They are counted but not listed.
  - `allowed`: entries with `between` (a pair of tier names), `path` (a file, or a folder ending in `/`) and a non-empty `reason`.
- `PairReport`: the result for one pair of neighbouring tiers. Fields are `from`, `to`, `counted`, `allowed` (path plus reason), `unexplained` (the findings) and `staleEntries`.
- `loadConfig(file)`: reads and parses the YAML and validates it against the schema. It throws a `ZodError` on a mismatch.
- `differingFiles(repo, from, to)`: runs `git diff --name-only -z --no-renames` between two refs, with `:!src/modules` excluded. It returns sorted paths, and a rename shows up as a delete plus an add.
- `covers(entry, file)`: an internal helper. A folder entry (trailing `/`) matches by prefix, and any other entry matches by exact path.
- `tierParity(repo, config)`: for each pair of neighbouring tiers, it diffs the two branches and sorts the differing files into one of three groups.
  - Files under a `counted` prefix are only counted.
  - Files covered by an allow-list entry for that exact pair are listed as allowed, with the entry's reason.
  - Everything else is unexplained.
  
  Allow-list entries for the pair that match no differing file are reported as stale.
- `formatReport(reports)`: renders the reports as Markdown, one `## from → to` section per pair. Each section gives the unexplained files, the allowed count, the counted count and any stale entries.

## Relationships
- `scripts/git-base.ts`: provides `gitEnvironment()`, which is passed as the environment for the `git diff` subprocess.
- `scripts/audit/tier-parity/run-tier-parity.ts`: the sibling runner. It is presumably what `npm run audit:tier-parity` calls, using `loadConfig`, `tierParity` and `formatReport`.
- `scripts/audit/ddd-drift/SKILL.md`: the ddd-drift audit cites this report.
- `tests/unit/scripts/audit/tier-parity.test.ts`: the unit tests for this module.

## Notes
- `tierParity` pairs `config.tiers[index]` with `tier` from the `slice(1)` list, so each tier is compared with the one before it in merge-forward order.
- Allow-list entries only apply to the exact `between: [from, to]` pair. A difference that is allowed for one pair is unexplained for another.
- `counted` files are never checked against the allow-list.
- Staleness is judged only against in-scope files, meaning the differing files that are not `counted`.
- `differingFiles` raises a git error if a ref can't be resolved. Its `maxBuffer` is 256 MiB.
- Because the frontend holds a byte-identical copy, any change here has to be made in both repos.
