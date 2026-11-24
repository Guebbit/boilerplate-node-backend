---
type: reference
audience: [developer, operator]
---

# CI across the tier branches

The repository ships as three long-lived branches. CI treats each as a branch of its own and pairs it
with the same tier of the frontend.

```mermaid
flowchart LR
    main["main<br/>the empty tier"] --> core["core<br/>the platform"] --> shop["demo-shop<br/>core + the shop"]

    classDef tier fill:#dbeafe,stroke:#2563eb,color:#111827;
    class main,core,shop tier;
```

A fix lands on `main`, then flows to `core`, then to `demo-shop`.

## What runs where

| Trigger                               | Where it runs                                                                                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Push (`ci`, `codeql`, `image-scan`)   | The branch pushed: `main`, `core` or `demo-shop`.                                                          |
| Pull request                          | Its own head. `resolve-frontend` pairs it with the frontend branch named like the PR's **base**.           |
| `audit`, `codeql`, `image-scan` cron  | All three tiers: one matrix job each, `ref:` set to the tier.                                              |
| `fuzz`, `order-random`, `k8s-rig`     | A matrix over `core` and `demo-shop`; the empty `main` has nothing to run.                                 |
| `mutation` sweep, `zammad-advisories` | `demo-shop` only: the full tree, and the one tier that carries the Zammad module and its pin.              |
| `pending-updates` cron                | The default branch (`main`) only: the pins it reads are the same in every tier.                            |
| Dependabot version updates            | `target-branch` entries for `core` and `demo-shop` beside the default branch, in `.github/dependabot.yml`. |

A cron schedule runs the workflow file of the **default branch** (`main`). That is why every scheduled
job names the tier it checks out instead of trusting `github.ref`.

## The paired frontend

`resolve-frontend` runs `git ls-remote` for `refs/heads/<tier>` on the frontend and falls back to its
default branch when there is none (a PHP twin, a feature branch). `spec-identity` and every `frontend-e2e`
slice check out that one sha. The frontend's `paired-backend` action applies the same rule to the backend.

## A job that needs a module

A job cannot test the file tree in its own `if:`. `detect-modules` in `ci.yml` does it once
(`test -d src/modules/<name>`) and the job reads its output, so a tier without the module shows the job as
skipped instead of red. Add an output there when another job starts to need a module.

## Security alerts

Dependabot's security alerts and security updates read the default branch only. The weekly `audit.yml`
runs `npm audit --omit=dev --audit-level=moderate` on every tier and opens its tracking issue when one
fails (and closes it when the next run is green), so an advisory against a dependency only `core` or `demo-shop` ships is still seen.
