---
source: scripts/ci/licence-check.ts
source_sha256: 53170b5f3397795d71c5aa14db1cfad7fc2942562affc5909e1ab184dd192b97
context_sha256: 912668f8e0aa4fad12218cf6578ac5fda1391743ae7cbb24b6c244af693ff554
generated_at: 2026-12-24T23:19:38.642040+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/licence-check.ts

## Purpose
A CI script that reads the lockfile (`package-lock.json`) and the allow file (`.github/licence-allow.yml`), both from the working directory, and prints a markdown report of packages whose licence needs a person's review, for use as a CI job summary. It never fails a build over a licence. Findings are decisions to record, not errors. The frontend keeps a byte-identical copy of this file.

## Key elements
- `allowFileSchema` / `AllowFile`: strict zod schema for the allow file. It has `allow` (allowed SPDX licences), `corrections` (a licence for a package that states none, with `source` and `checked` date) and `exceptions` (`package`, `licence`, `reason`, `reviewBy` date). Unknown keys are rejected.
- `lockSchema` / `Lock`: the part of a v3 lockfile that is read (`version`, `license`, `dev`, `link`, `dependencies`, `optionalDependencies`).
- `Finding` and `Reviewed`: result shapes. A `Finding` carries `shipped` and `why`. `Reviewed` is a package a person already looked at.
- `shippedPackages(lock)`: returns the lock paths counted as shipped. These are every non-root, non-link entry not marked `dev`, plus everything reachable from `DOCS_SITE_ROOTS` (`mermaid`, `vitepress`) through `dependencies` and `optionalDependencies`. Dependencies are resolved Node-style by `resolveDependency`, which walks up the nested `node_modules`.
- `licenceFindings(lock, allowFile, today)`: classifies each package into `findings` or `reviewed`.
  - No `license` field: a finding "no licence field", unless a correction exists, in which case it is reviewed.
  - A licence not satisfied by the allow list: a finding "not on the list", unless a matching exception exists. A matching exception whose `reviewBy` is before `today` becomes a finding "review date passed (...)". Otherwise it is reviewed.
- `licenceReport(result)`: renders the markdown. It has "In what we ship" and "Development only" tables, a collapsible "Already reviewed" list, and a closing hint on how to resolve findings.
- The entry-point block parses both files, prints the report with `console.info`, and sets `process.exitCode = 1` only on read or parse errors, logged as `[licence-check] ...`.

## Relationships
- `tests/unit/scripts/ci/licence-check.test.ts` tests the exported functions. The entry-point guard exists so that importing the module doesn't read the lock.
- `scripts/ci/known-until.ts` is a graph neighbor, but this file doesn't import it or refer to it.

## Notes
- `isAllowed` treats an invalid SPDX expression (for example `AGPLv3.0`) as not allowed, so it shows up as "not on the list" instead of throwing.
- The shipped set deliberately over-counts, because vitepress build tools are included. The code comments say too much is the safe side.
- Exceptions match on both package name and exact licence string.
- Review dates are compared as `YYYY-MM-DD` strings. `today` comes from `new Date().toISOString()`, which is UTC.
- The entry-point check matches `process.argv[1]`'s basename against `licence-check.ts`.
- The file's header comment points to a "licence-report" section of the dependency-audit documentation for background.
