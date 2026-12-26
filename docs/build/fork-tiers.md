---
type: reference
audience: [developer, operator]
---

# CI across the tier repositories

The project ships as three tiers in two repositories. Empty and core are the `main` and `core` branches of
`boilerplate-node-backend`; the shop is `poc-shop-backend`, a fork of core. One set of workflow files serves
all of them, so nothing in `.github` names a tier but `core`.

The tiers, what each holds and where a fix lands are in [Branches and forks](../understand/branches-and-forks.md).
This page is only what CI does in each repository.

## What runs where

| Trigger                                                          | Where it runs                                                                                                                                                       |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Push (`ci`, `codeql`)                                            | `main` and `core` of the repository pushed.                                                                                                                         |
| Push (`image-scan`)                                              | `main` and `core` of the repository pushed.                                                                                                                         |
| Pull request                                                     | Its own head. `resolve-frontend` pairs it by tier, below.                                                                                                           |
| `audit`, `codeql`, `image-scan`, `pending-updates` cron (Friday) | First cron: `main` of the repository the schedule runs in. Second cron: `core`, only where `vars.SCHEDULE_CORE` is `true`.                                          |
| `publish-image` (`ci`)                                           | Push to `main` where `vars.PUBLISH_IMAGE` is `true`: the shop's repositories only. The image is named after the repository, tagged `<sha>` and `latest`.            |
| `dependency-drill`, `k8s-rig` cron (Tuesday)                     | First cron: `main`. Second cron: `core`, only where `vars.SCHEDULE_CORE` is `true`.                                                                                 |
| `mutation` sweep (monthly)                                       | `main` on the 1st; `core` on the 4th, only where `vars.SCHEDULE_CORE` is `true`; the shop on the 9th. `mutation-diff` runs on every PR, those into `core` included. |
| `fuzz` first cron (Tuesday and Friday)                           | `main` of the repository the schedule runs in.                                                                                                                      |
| `fuzz` second cron (the same days)                               | `core`, only where `vars.SCHEDULE_CORE` is `true` (`boilerplate-*`): a second cron in the same file, which checks out `core`.                                       |
| Dependabot version updates                                       | The default branch, from `.github/dependabot.yml`: one set of entries, no `target-branch`, none for `core`.                                                         |
| `dependabot-automerge`                                           | Pull requests of Dependabot, where `vars.DEPENDABOT_AUTOMERGE` is `true`.                                                                                           |

The shop's days are its own files', not the empty tier's, and the shop has no core cron. Every day and hour is on [the CI calendar](./ci-calendar.md).

A cron schedule runs the workflow file of the default branch, so core's runs are a second cron in the same file
on `main`, and the job checks out `core` when that cron fired (`github.event.schedule`). The shop's repositories
have no `core` branch, so the core cron runs only where `vars.SCHEDULE_CORE` is `true`. Its failures open a
`ci-red:<workflow>:core` issue, apart from `main`'s.

## Repository settings

| Setting                     | Where it is set                | What it does                                                                                                                                                      |
| --------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vars.SPEC_SIBLING_REPO`    | every repository               | The paired repository, as `owner/repo` (this repository's frontend, or its backend). Each repository pairs with its own.                                          |
| `vars.PUBLISH_IMAGE`        | the shop's repositories only   | `true` lets `publish-image` push and the weekly re-scan read what it pushed. `boilerplate-*` (empty and core) publishes nothing.                                  |
| `vars.SCHEDULE_CORE`        | `boilerplate-*` only           | `true` lets core's second crons run (`audit`, `codeql`, `dependency-drill`, `fuzz`, `image-scan`, `k8s-rig`, `mutation`, `pending-updates`); elsewhere they skip. |
| `vars.IMAGE_REGISTRY`       | where an image is published    | The registry `publish-image` pushes to, as in [deploy and rollback](../operate/deploy-and-rollback.md#with-a-registry).                                           |
| `vars.DEPENDABOT_AUTOMERGE` | every repository that wants it | `true` lets small Dependabot updates [merge by themselves](./dependency-vetting.md#dependabot-policy). Set last, after the ruleset on `main`.                     |

The workflows still fall back to `boilerplate-*`'s frontend, `Guebbit/boilerplate-vue-frontend`, when
`SPEC_SIBLING_REPO` is unset. That fallback is right for one repository only, so each repository sets the
variable and the fallback is dropped in the first change after 1.0.

## The paired frontend

`resolve-frontend` pairs by tier on `vars.SPEC_SIBLING_REPO`. A run on `core` (a PR into `core`, a push to `core`,
core's own cron) runs `git ls-remote <repository> refs/heads/core` and fails loudly when the frontend has no
`core`. Every other run reads `HEAD`, the frontend's default branch: `main` with `main` in `boilerplate-*`, the
shop's `main` with the shop's `main`. `spec-identity` and every `frontend-e2e` slice check out that one sha. The
frontend's `paired-backend` action applies the same rule to the backend.

## A job that needs a module

A job cannot test the file tree in its own `if:`. `detect-modules` in `ci.yml` does it once
(`test -d src/modules/<name>`) and the job reads its output, so a repository without the module shows the job
as skipped instead of red. The same file therefore serves every tier.

| Output    | Read by                                      | Why that module                                    |
| --------- | -------------------------------------------- | -------------------------------------------------- |
| `account` | `replicas`, `broker`, `test-contract-cookie` | Every case starts with the sign-up and login flow. |

`backup-drill` and `deploy-drill` read no module, so they run in every repository. Add an output when another
job starts to need a module. Chromium is not an output: both image stages (`dev` and `runtime`) copy the `browser` module's `module.yaml` when it exists and install Chromium only then, so every builder gets the same answer with no flag.

## Security alerts

Each repository's default branch is the only branch its Dependabot alerts and updates read, so they cover
`main`; `core` gets no Dependabot and takes its updates through the merge up from `main`. The weekly
`audit.yml` runs `npm audit --omit=dev --audit-level=moderate` on `main` and, with its core cron
(`'42 1 * * 5'`), on `core` where `vars.SCHEDULE_CORE` is `true`; it opens its tracking issue when one fails
(the next green run closes it). The shop's repositories have no `core`, so theirs audits the shop on its own day.
