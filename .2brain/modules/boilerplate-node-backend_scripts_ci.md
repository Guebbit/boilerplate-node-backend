---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/ci/
files: 7
updated: 2026-12-29T05:30:13.826487+00:00
---

# scripts/ci/

## Purpose

`scripts/ci/` holds the repository's CI helper scripts. They validate workflow files, report on image and licence scans, check that dated exceptions haven't expired, and flag operational problems such as stalled schedules, tight job timeouts and old unpushed commits. Most are run through `npm run` scripts or as steps in GitHub Actions workflows. Several only report and never fail a build.

## Key parts

- **Workflow validation**
  - `check-workflows.mts` runs as `npm run check:workflows`. It parses every GitHub Actions workflow and composite action with GitHub's own `@actions/workflow-parser`. This catches YAML that is valid but not a valid workflow, such as a misspelt key or an expression that uses a context the location doesn't provide. GitHub would otherwise reject these only after the push. It also enforces one Dependabot rule that no parser or schema covers.
- **Security and compliance reporting**
  - `image-scan-report.mts` turns one image's Grype JSON into a short Markdown table. The table shows which program is affected, which vulnerability it is and which version fixes it. Grype names the Go library, so the script maps it back to the program. Usage: `node scripts/ci/image-scan-report.mts <title> <grype.json> > grype-report.md`.
  - `licence-check.ts` reads `package-lock.json` and `.github/licence-allow.yml` and prints a Markdown report for a CI job summary. The report lists packages whose licence needs a person's review. It never fails a build.
- **Expiry and hygiene checks**
  - `known-until.ts` runs as `npm run check:expiry`. It reads the review dates recorded for ignored findings and exceptions. It warns 14 days before a date and fails once the date has passed.
  - `unpushed.ts` runs as `npm run check:unpushed`. It warns, and never fails, when local commits are more than a day old and not yet on any `origin` branch.
- **CI health monitoring**
  - `schedule-watchdog.ts` detects scheduled workflows that GitHub has silently disabled after 60 days without repository activity. It exits non-zero so the run goes red. It only reports, uses a read-only token and leaves re-enabling to the owner.
  - `timeout-headroom.ts` compares each job's median duration over its last 10 successful runs with its `timeout-minutes` cap. This covers workflows in this repository and its paired frontend repository. It prints a Markdown table of jobs at 50% of the cap or more and flags those at 75% or more. The weekly `pending-updates` issue embeds this table.

`known-until.ts`, `licence-check.ts` and `unpushed.ts` are documented as byte-identical copies of files in the frontend repository. Change them in both places together.

## How it connects

The only recorded dependency is `src/infrastructure/config/`. The provided file descriptions don't say which script uses it or how. Otherwise the scripts are standalone. They read repository files such as the lockfile, the allow file and the workflow definitions, or query GitHub and Grype output.

## Where to start

- `check-workflows.mts`: the clearest example of a commit-time guard, and it runs on every change to workflow files.
- `known-until.ts`: it shows the repo's convention of dated exceptions that must be renewed deliberately.

## Connected modules
```mermaid
flowchart LR
    m_scripts_ci["scripts/ci/"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_scripts_ci --- m_src_infrastructure_config
    style m_scripts_ci stroke-width:3px
```

[[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]]

## Files
- `scripts/ci/check-workflows.mts` — A CI check, run with `npm run check:workflows`. It parses every GitHub Actions workflow and composite action with GitHub's own parser (`@actions/workflow-parser`). It also enforces one Dependabot rule that no parser or schema covers. Some YAML is valid but is not a valid workflow, for example an expression that names a context the place doesn't have, or a misspelt key. GitHub only rejects that after the push, and this script rejects it in the commit check instead.
- `scripts/ci/image-scan-report.mts` — Turns one image's Grype JSON scan into a short Markdown table a person can act on: which program carries the vulnerability, which hole it is, and which version repairs it. Grype's own table names the Go library rather than the program, so this script maps it back to the program. It is run as `node scripts/ci/image-scan-report.mts <title> <grype.json> > grype-report.md`.
- `scripts/ci/known-until.ts` — A CI script (`npm run check:expiry`) that reads the dates the repo has written down for reviewing ignored findings or exceptions. It warns 14 days before a date and fails once the date has passed, so renewing one has to be a deliberate commit. The header says the frontend carries a byte-identical copy of this file.
- `scripts/ci/licence-check.ts` — A CI script that reads the lockfile (`package-lock.json`) and the allow file (`.github/licence-allow.yml`), both from the working directory, and prints a markdown report of packages whose licence needs a person's review, for use as a CI job summary. It never fails a build over a licence. Findings are decisions to record, not errors. The frontend keeps a byte-identical copy of this file.
- `scripts/ci/schedule-watchdog.ts` — A CI script (run with `npx tsx scripts/ci/schedule-watchdog.ts`) that detects scheduled GitHub Actions workflows that have silently stopped running. GitHub disables a schedule after 60 days without repository activity and gives no notice. This script exits non-zero so the workflow run goes red. It only reports. Re-enabling a workflow is left to the owner. It reads public data only, using a read-only token.
- `scripts/ci/timeout-headroom.ts` — A CLI script (run with `tsx`) that measures how close each CI job runs to its `timeout-minutes` cap. For each workflow file in this repository and its paired frontend repository, it compares the median duration of each job over the last 10 successful runs with the cap the file sets. It prints a markdown table of jobs at 50 % of the cap or more, and flags those at 75 % or more. The weekly `pending-updates` issue embeds this table. A cap sized on a small tier can fail on the largest one, and a job that passes at 90 % of its cap is a flake waiting for a slow runner.
- `scripts/ci/unpushed.ts` — A CLI script (`npm run check:unpushed`) that warns, but never fails, when local commits have waited more than a day to be pushed to `origin`. The age is measured from the oldest commit that no `origin` branch has. The aim is to avoid reviewers reading stale code and to avoid losing unpushed work. The file says the frontend carries a byte-identical copy.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
