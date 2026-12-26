---
source: scripts/ci/licence-check.ts
source_sha256: 53170b5f3397795d71c5aa14db1cfad7fc2942562affc5909e1ab184dd192b97
context_sha256: 912668f8e0aa4fad12218cf6578ac5fda1391743ae7cbb24b6c244af693ff554
generated_at: 2026-12-24T23:29:51.000513+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/licence-check.ts

## Purpose
A CI script that reads the lockfile (`package-lock.json` in the working directory) and the allow file (`.github/licence-allow.yml` in the working directory) and prints a markdown report of packages whose licence needs a person's review, for use as a CI job summary. It never fails a build over a licence: findings are decisions to record, not errors. The frontend carries a byte-identical copy of this file.

## Key elements
- `allowFileSchema` / `AllowFile`: strict zod schema for the allow file. It has `allow` (SPDX licences), `corrections` (a licence for a package that states none, with `source` and `checked` date) and `exceptions` (`package`, `licence`, `reason`, `reviewBy` date). Unknown keys are rejected.
- `lockSchema` / `Lock`: the part of a v3 lockfile that is read: each entry's `version`, `license`, `dev`, `link`, `dependencies` and `optionalDependencies`.
- `Finding` / `Reviewed`: result types. A finding carries a `shipped` flag and a `why`. A reviewed item is a package already looked at.
- `shippedPackages(lock)`: returns the lock paths counted as shipped. These are all non-`dev`, non-link entries, plus everything reachable from `DOCS_SITE_ROOTS` (`mermaid`, `vitepress`) through `dependencies` and `optionalDependencies`. It resolves each dependency the way Node does, using the nearest `node_modules` first and then each parent's.
- `licenceFindings(lock, allowFile, today)`: classifies every package and returns `{ findings, reviewed }`:
  - No `license` field: it is a finding ("no licence field") unless a correction exists, in which case it is reviewed.
  - The licence is not allowed by the allow list: it is a finding ("not on the list") unless a matching exception exists. An exception whose `reviewBy` is before `today` is a finding ("review date passed"). A current exception is reviewed.
- `licenceReport(result)`: renders the markdown. It has a "Licences to review" heading and tables split into "In what we ship" and "Development only". An "Already reviewed" `<details>` list follows, and a closing hint appears when there are findings.
- Entry-point block: parses both files, prints the report with `console.info`, and sets `process.exitCode = 1` only on a read or parse error.

## Relationships
- `tests/unit/scripts/ci/licence-check.test.ts` tests this file. It can import the exported functions because the CLI block runs only when the script is the entry point.
- `scripts/ci/known-until.ts` has no visible interaction in this file's code. No import or reference to it appears here.

## Notes
- `isAllowed` treats an invalid SPDX expression (e.g. `AGPLv3.0`, which makes `spdx-satisfies` throw) as "not allowed", so it shows up as "not on the list".
- The shipped computation counts the docs site's build tools too. The code comment says over-counting is the safe side.
- Both input files are read from the current working directory. The date comes from `new Date()` in UTC and is compared as a `YYYY-MM-DD` string.
- Exceptions match on both package name and exact licence string. Packages are matched by name only, so nested copies of the same name share a correction or exception.
- The entry-point guard checks `path.basename(process.argv[1])` against `licence-check.ts`.
