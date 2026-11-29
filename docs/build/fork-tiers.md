---
type: reference
audience: [developer, operator]
---

# CI across the tier repositories

The project ships as three repositories, one per fork tier. Each one is a tier of its own, and CI treats
its default branch, `main`, as that tier. One set of workflow files serves all three, so nothing in `.github`
names a tier.

The tiers, what each holds and where a fix lands are in [Branches and forks](../understand/branches-and-forks.md).
This page is only what CI does in each repository.

## What runs where

| Trigger                                                           | Where it runs                                                                                                              |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Push (`ci`, `codeql`, `image-scan`)                               | `main` of the repository pushed.                                                                                           |
| Pull request                                                      | Its own head. `resolve-frontend` pairs it with the default branch of `vars.SPEC_SIBLING_REPO`.                             |
| `audit`, `codeql`, `image-scan` cron                              | `main` of the repository the schedule runs in.                                                                             |
| `publish-image` (`ci`)                                            | Push to `main` where `vars.PUBLISH_IMAGE` is `true`: the image is named after the repository, tagged `<sha>` and `latest`. |
| `dependency-drill`, `fuzz`, `order-random`, `k8s-rig`, `mutation` | `main` of the repository the schedule runs in.                                                                             |
| `zammad-advisories`                                               | The same, and skipped where `src/modules/zammad` is absent: only the shop carries the module and its pin.                  |
| `pending-updates` cron                                            | `main` of the repository it runs in: it reads that repository's own pins.                                                  |
| Dependabot version updates                                        | The default branch, from `.github/dependabot.yml`: one set of entries, no `target-branch`.                                 |

A cron schedule runs the workflow file of the default branch, which is the only branch each repository's
workflows ever see.

## Repository settings

| Setting                  | Where it is set               | What it does                                                                                                            |
| ------------------------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `vars.SPEC_SIBLING_REPO` | every repository              | The paired repository, as `owner/repo` (this repository's frontend, or its backend). Each tier pairs with its own.      |
| `vars.PUBLISH_IMAGE`     | core and shop; unset on empty | `true` lets `publish-image` push and the Monday re-scan read what it pushed. The empty tier publishes nothing.          |
| `vars.IMAGE_REGISTRY`    | where an image is published   | The registry `publish-image` pushes to, as in [deploy and rollback](../operate/deploy-and-rollback.md#with-a-registry). |

The workflows still fall back to the empty tier's frontend, `Guebbit/boilerplate-vue-frontend`, when
`SPEC_SIBLING_REPO` is unset. That fallback is right for one tier only, so each repository sets the variable
and the fallback is dropped in the first change after 1.0.

## The paired frontend

`resolve-frontend` runs `git ls-remote <repository> HEAD` on `vars.SPEC_SIBLING_REPO`: the frontend's default
branch. `spec-identity` and every `frontend-e2e` slice check out that one sha. The frontend's `paired-backend`
action applies the same rule to the backend.

## A job that needs a module

A job cannot test the file tree in its own `if:`. `detect-modules` in `ci.yml` does it once
(`test -d src/modules/<name>`) and the job reads its output, so a repository without the module shows the job
as skipped instead of red. The same file therefore serves every tier.

| Output      | Read by                                          | Why that module                                                              |
| ----------- | ------------------------------------------------ | ---------------------------------------------------------------------------- |
| `account`   | `replicas`, `broker`, `frontend-e2e`             | Every case starts with the sign-up and login flow.                           |
| `invoicing` | `publish-image`; `image-scan`'s `detect-modules` | The one reader of Chromium: the image bakes it in only where `invoicing` is. |
| `zammad`    | `zammad`                                         | The help desk boots from the module's own services.                          |

`backup-drill` and `deploy-drill` read no module, so they run in every repository. Add an output when another
job starts to need a module.

## Security alerts

Each repository's default branch is the only branch its Dependabot alerts and updates read, so they cover
exactly what that repository ships. The weekly `audit.yml` runs `npm audit --omit=dev --audit-level=moderate`
there and opens its tracking issue when one fails (and closes it when the next run is green).
