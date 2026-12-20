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
    Build["docker build<br/>one image per matrix cell"] --> Syft["Syft: SBOM"]
    Syft --> Grype["Grype: vulnerabilities"]
    Grype --> Sarif["SARIF to the Security tab<br/>+ report artifact"]
    Grype --> Gate{"scheduled run and a<br/>fixed high finding?"}
    Gate -- yes --> Red["run fails, tracking issue opens"]
    Gate -- no --> Green["report only"]
```

## Tools

[Syft](https://github.com/anchore/syft) writes the SBOM and [Grype](https://github.com/anchore/grype) matches it
against vulnerability data. Not Trivy (see the file's header). A finding that cannot be fixed yet is ignored with a
`known-until` date: [Remediation time frames](./dependency-vetting.md#remediation-time-frames).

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

| Command                                 | Effect                                                          |
| --------------------------------------- | --------------------------------------------------------------- |
| `npm run check:expiry`                  | Fails once a `known-until` date in `.github/grype/` has passed. |
| Actions, "Run workflow" on `image-scan` | A run on demand.                                                |
