---
source: scripts/ci/image-scan-report.mts
source_sha256: f53e00dcf30814fa430389f12370e44b7b5fa7db157d247cba5120a865706a8d
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:03:32.331424+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/image-scan-report.mts

## Purpose
Turns one image's Grype JSON scan into a short Markdown table a person can act on: which program carries the vulnerability, which hole it is, and which version repairs it. Grype's own table names the Go library rather than the program, so this script maps it back to the program. It is run as `node scripts/ci/image-scan-report.mts <title> <grype.json> > grype-report.md`.

## Key elements
- `SEVERITIES`: the set `Critical` and `High`. These are the severities that turn the scheduled scan red.
- `GrypeReport`: the subset of Grype's `-o json` output that the script reads (`matches` with `vulnerability`, `artifact` and `matchDetails`).
- `title` and `file`: taken from `process.argv` as the heading (the image) and the path to Grype's JSON.
- `rows`: a `Map` from the row's first three cells (severity, program, hole ID) to a `Set` of "library + repaired version" strings. It merges the case where Go and `x/net` carry the same hole.
- Match loop:
  - It skips matches that are not High or Critical, and matches with no fix versions.
  - For `go-module` artifacts, the program is the basename of the first location path, falling back to the artifact name. Otherwise it is the artifact name.
  - The library is written as `Go` when the artifact is `stdlib`. Otherwise it is the artifact name in backticks.
  - The repair is `matchDetails[0].fix.suggestedVersion`, falling back to `fix.versions` joined with " or ".
- Output: prints `### <title>` followed by a four-column table (Severity, Program, Hole, Repaired in), or "Nothing high or critical with a fix." when `rows` is empty. Rows are sorted as strings, so critical comes first and the rest groups by program.

## Relationships
No dependency-graph neighbors. It imports only `node:fs` and `node:path`. Per its header comment, `image-scan.yml` (which builds the issue) and `scripts/security/pending-updates.sh` (which reads the critical rows) consume its output. Documentation is in `docs/build/image-scan.md#the-report`.

## Notes
- It must stay `.mts` and use only Node built-ins, because the workflow runs it with plain `node` and no install.
- Accepted holes are already absent from Grype's `matches`. A push scans more than the scheduled scan reports, and the remainder is in the SARIF output.
- Input without a `matches` array throws in the loop instead of reading as "no holes".
- Library names are wrapped in backticks on purpose. A scoped package such as `@scope/name` written plainly in the public issue would notify an account.
- The sort relies on severity being the first cell. Alphabetically, `| Critical` sorts before `| High`.
