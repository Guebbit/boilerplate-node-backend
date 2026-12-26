---
type: reference
audience: [developer]
---

# Image scan

`image-scan.yml` builds every image the repository ships and reports what is inside it. The `container-gate` job
proves an image _works_ ([Image gates](./image-gates.md)); this asks what it carries.

## What it catches

A known vulnerability in a package of a base image or of the production dependencies, between pushes. The scope
(which images, which are left out) and how to read the weekly result are owned by
[Deployment hardening](../operate/deployment-hardening.md#what-the-scan-covers) and
[Reviewing the weekly scan](../operate/deployment-hardening.md#reviewing-the-weekly-scan).

```mermaid
flowchart LR
    Build["docker build<br/>one image per matrix cell"] --> Syft["Syft: SBOM,<br/>kept in the artifact"]
    Build --> Grype["Grype: vulnerabilities"]
    Grype --> Sarif["SARIF to the Security tab<br/>+ report artifact"]
    Grype --> Gate{"scheduled run and a<br/>fixed high finding?"}
    Gate -- yes --> Red["run fails, the issue names<br/>program, hole, repair"]
    Gate -- no --> Green["report only"]
```

## Tools

[Grype](https://github.com/anchore/grype) reads the image itself and matches what it finds against vulnerability
data. [Syft](https://github.com/anchore/syft) writes the SBOM, kept to answer "are we affected?" later. Grype does not
read that SBOM: it has no function names, and with them Grype leaves out a hole whose function is not in the Go program.
Not Trivy (see the file's header).

A hole that cannot be repaired yet is one line of `.github/grype/backup-known.yaml`: one hole, one program, one
reason, for the backup image only. The whole list ends on its `known-until` date
([Remediation time frames](./dependency-vetting.md#remediation-time-frames)). The Friday run fails once the date has
passed, and a new line or a later date needs the owner's yes.

## The report {#the-report}

`scripts/ci/image-scan-report.mts` turns Grype's file into one table per image: the severity, the program, the hole,
and the version that repairs it. High or worse with a repair, critical first. The table is in the run's page, in the
artifact, and:

| Image       | Where a person reads it                                                                                                                |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Our own     | The "image scan red" issue, which the red Friday run opens or comments. `main` and `core` have one each                                |
| Third-party | The top of the weekly [pending-updates issue](./dependency-vetting.md#pending-updates): the critical ones, and if an update is waiting |

The issue keeps three things apart: holes to repair, the accepted list past its date, and an image that failed to build
or scan. One image can stand under more than one. A green Friday run closes it; a push does not.

## Example

`.github/workflows/image-scan.yml`, the triggers:

```yaml
on:
    schedule:
        # Base-image CVEs disclosed between pushes are still worth finding. 01:52 UTC Friday, the backend's scan
        # block (docs/build/fork-tiers.md).
        - cron: '52 1 * * 5'
        # Core's run, half an hour later; a schedule only runs on the default branch, so it checks out `core`.
        # Only where `vars.SCHEDULE_CORE` is `true` (`boilerplate-*`): the shop has no `core` branch.
        - cron: '22 2 * * 5'
    push:
        branches:
            - main
            - core
        paths:
            - 'docker/**'
            # On a tier that has the `browser` module: its Chromium rides in the `runtime` image.
            - 'src/modules/browser/**'
            - 'compose*.yaml'
```

## When it runs

Friday, first cron `main`, second cron `core` ([CI calendar](./ci-calendar.md)); pushes and pull requests scan
only when `docker/**`, `compose*.yaml`, `k8s/**`, the Grype config or `package-lock.json` change. A push or a pull
request only reports; the Friday run is the gate.

## Commands

| Command                                                      | Effect                                                          |
| ------------------------------------------------------------ | --------------------------------------------------------------- |
| `npm run check:expiry`                                       | Fails once a `known-until` date in `.github/grype/` has passed. |
| `node scripts/ci/image-scan-report.mts <title> <grype.json>` | The table of a Grype file made with `-o json`.                  |
| Actions, "Run workflow" on `image-scan`                      | A run on demand.                                                |
