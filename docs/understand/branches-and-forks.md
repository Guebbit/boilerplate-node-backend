---
type: concept
audience: [developer, architect]
---

# Branches and forks

The repository ships as three long-lived branches, one per fork tier. This page is the design: which
tier holds what, where a fix lands, and the one rule that keeps the merges quiet.

::: warning Design, not yet built
Today there is one tree, `main`. The three branches arrive with the fork work: re-prove
`demo-shop`, cut `core`, cut the empty tier.
:::

"Fork tiers" are not the module tiers. The four module tiers (`app`, `modules`, `kernel`, `infrastructure`) sort code
inside one tree: [The four tiers](./modules-tiers.md). Fork tiers sort whole branches.

## The three fork tiers

```mermaid
flowchart LR
    main["main<br/>empty"] -- "merge forward" --> core["core<br/>the platform"] -- "merge forward" --> shop["demo-shop<br/>core + the shop"]

    classDef tier fill:#dbeafe,stroke:#2563eb,color:#111827;
    class main,core,shop tier;
```

| Branch      | Holds                                                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| `main`      | The framework only: kernel, infrastructure, app, and the `example` module. No feature module, login included.           |
| `core`      | `main` plus ten modules: site, access, account, users, api-keys, antibot, locales, webhooks, audit-logs, observability. |
| `demo-shop` | `core` plus everything else: the shop, tasks, notifications, analytics, the Zammad help desk. Today's tree.             |

`example` stays in every tier: it is the mold a module is copied from.

## Where a fix lands

A fix lands on **the lowest tier that has the code**, then flows forward.

| The code lives in      | Fix it on   | It then reaches              |
| ---------------------- | ----------- | ---------------------------- |
| kernel, infrastructure | `main`      | `core`, then `demo-shop`     |
| a core module          | `core`      | `demo-shop`                  |
| a shop module          | `demo-shop` | nowhere: it is the last tier |

The strip commits that cut `core` and the empty tier merge forward with `-s ours`. Without it, the next
forward merge would see the deletions as the upstream tier's news and delete the modules again.

## No shop words in core modules

Core modules carry no shop words: purchase holds and the own-order audit flag belong to `orders`.
Shop behaviour lives in a shop module that extends the core one through its contract.

Why: a fix in a mixed module cannot land on the lowest tier. In a simulation made during the decision,
6 of 9 fixes placed in mixed core modules conflicted when merged forward. GitLab reached the same
conclusion the other way round and merged its two editions into one codebase:
[Why GitLab uses one codebase for Community & Enterprise](https://about.gitlab.com/blog/2019/08/23/a-single-codebase-for-gitlab-community-and-enterprise-edition/).

## Image tags

| Tier        | Publishes                                         |
| ----------- | ------------------------------------------------- |
| `main`      | Nothing.                                          |
| `core`      | `core-<sha>` and the moving tag `core`.           |
| `demo-shop` | `demo-shop-<sha>` and the moving tag `demo-shop`. |

`publish-image` (`.github/workflows/ci.yml`) fires on a push to `core` or `demo-shop` and never on
`main`. It needs `vars.IMAGE_REGISTRY`; with it unset the job is skipped.

## Read next

- [CI across the tier branches](../build/fork-tiers.md): what CI runs on each branch.
- [The four tiers](./modules-tiers.md): the module tiers, not the branches.
