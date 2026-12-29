---
source: scripts/ci/image-scan-report.mts
source_sha256: f53e00dcf30814fa430389f12370e44b7b5fa7db157d247cba5120a865706a8d
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:50:17.524309+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/image-scan-report.mts

## Purpose
Turns one image's Grype JSON scan (`-o json`) into a short Markdown table that a person can act on: which program carries the vulnerability, which vulnerability it is, and which version repairs it. Grype's own table names the Go library rather than the program carrying it, so this script maps each match back to a program. It is run with plain `node`, with no install step.

```
node scripts/ci/image-scan-report.mts <title> <grype.json> > grype-report.md
```

## Key elements
- **`SEVERITIES`**: the set `Critical` and `High`. These are the severities that turn the scheduled scan red, and only they are listed.
- **`GrypeReport`**: the part of Grype's JSON that is read, which is `matches[]` with `vulnerability`, `artifact` and `matchDetails`.
- **CLI args**: `title` is used as the `###` heading, and `file` is the path to Grype's JSON. Both come from `process.argv.slice(2)`.
- **Row-building loop**:
  - It skips matches whose severity is not in `SEVERITIES` and matches with no `fix.versions`.
  - For `go-module` artifacts, the program is the basename of the first location path, falling back to the artifact name. For other artifact types it is the artifact name.
  - The row key is the string `| severity | \`program\` | id |`.
  - The "repaired in" value is `<library> <version>`. The version is `matchDetails[0].fix.suggestedVersion`, falling back to all `fix.versions` joined with " or ". The library is `Go` for `stdlib` and otherwise the artifact name in backticks.
- **`rows`**: a `Map<string, Set<string>>` from row key to the set of library and repair strings. This merges cases where Go and `x/net`, for example, carry the same hole in the same program.
- **Output**: a table with the columns Severity, Program, Hole and Repaired in, or the line `Nothing high or critical with a fix.` if there are no rows. It is printed to stdout with `console.log`.

## Relationships
No neighbors in the dependency graph. It imports only the Node built-ins `node:fs` and `node:path`. According to its header comment, it is read by `image-scan.yml` (which builds the issue) and by `scripts/security/pending-updates.sh` (which reads the critical rows). It is documented in `docs/build/image-scan.md#the-report`.

## Notes
- Rows are sorted as plain strings. Because severity is the first cell, `Critical` sorts before `High`, then rows sort by program.
- Matches that Grype has already accepted are not in `matches`, so they never appear here.
- A Grype file with no `matches` field throws in the loop. This is deliberate, so a malformed file never reads as "no holes".
- Library names are wrapped in backticks on purpose. A scoped package such as `@scope/name` written plainly in the public issue would notify an account.
- The table lists only High or worse findings that have a fix. A push scans more than this, and the rest is in the SARIF output.
- It uses `.mts` and Node built-ins only (including `toSorted`), with no dependencies. The shebang says `tsx`, but the workflow runs it with `node`.
