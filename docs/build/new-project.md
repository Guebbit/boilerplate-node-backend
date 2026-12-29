---
type: task
audience: [developer]
---

# Start a New Project

What to do the day this boilerplate stops being a demo and starts being YOUR project.

::: warning The honest promise
**Clone or fork, pick a tier, pull later fixes yourself.** You take the tier that holds what you want
and build on it. This repo does not turn into a package you `npm update`, and nothing updates your
project by itself: later fixes reach it when you merge them,
[Keeping a fork up to date](../understand/branches-and-forks.md#keeping-a-fork-up-to-date). That needs
the shared history, which a clone or a fork has and a template copy has not. A packaged, updatable
version of the core is a later, bigger piece of work.
:::

## Before you start

- A clone or a fork of this repository. A copy made from the template has no shared history, so it
  cannot merge later fixes.
- Admin rights on the new GitHub repository (for the settings in step 1).
- A working local stack: [Getting Started](./run-locally.md).

## Steps

### 1 · Right after you clone: the GitHub settings {#right-after-you-clone-the-github-settings}

A clone or a template copy takes the files and **none of the repository settings**. The protections
below live in GitHub, outside git, so a fresh copy starts with all of them off. Switch them on once,
in the new repository's Settings:

```mermaid
flowchart LR
    Clone["clone or<br/>use as template"] --> Files["files arrive:<br/>workflows, dependabot.yml,<br/>SECURITY.md"]
    Clone --> Settings["settings do NOT arrive:<br/>every toggle below is off"]
    Settings --> Tick["tick the checklist<br/>once per repository"]
    Files --> Tick

    classDef ok fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef off fill:#fee2e2,stroke:#dc2626,color:#111827;
    class Files,Tick ok;
    class Settings off;
```

| Setting                                                    | What it gives you                                                                                                                              | Why the files cannot do it for you                                                                                                                                                            |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secret scanning **and push protection**                    | A pushed key or token is flagged, and a push carrying one is refused before it lands                                                           | A toggle, not a file. Push protection is the half that stops the leak rather than reporting it                                                                                                |
| Dependabot alerts and **security updates**                 | A vulnerable dependency raises an alert and a fix PR. `.github/dependabot.yml` only schedules _version_ updates                                | Alerts and security updates are separate switches from the version-update file                                                                                                                |
| Private vulnerability reporting                            | The "Report a vulnerability" button that `SECURITY.md` tells finders to use                                                                    | Without it the policy points at a form that does not exist ([Security](../understand/security.md#reporting-a-vulnerability))                                                                  |
| Require actions to be pinned to a full-length commit SHA   | A workflow that names an action by tag or branch fails. Every `uses:` here is already pinned to a SHA                                          | A setting, so it only protects the workflows you add later; the ones shipped already comply                                                                                                   |
| A ruleset on `main` requiring `ci` and `pr-title`          | The single `ci` job in `.github/workflows/ci.yml` becomes a real merge gate                                                                    | `ci.yml` only _defines_ the check; nothing makes a merge wait for it until the rule exists. A red push to `main` opens or updates one `CI red since <date>` issue, and a green push closes it |
| Allow auto-merge, then the variable `DEPENDABOT_AUTOMERGE` | Small updates of tested images and dev tools merge by themselves ([the clicks, in order](./dependency-vetting.md#dependabot-automerge-switch)) | The workflow sleeps until the variable is `true`; set it last, after the ruleset                                                                                                              |

None of this needs a line of code, and nothing here calls GitHub for you: a boilerplate that flipped
settings on your behalf would need a token with admin rights on your repository.

### The paired-frontend job {#ci-pairing}

`ci.yml` checks out the paired frontend to compare contracts. It looks for `Guebbit/boilerplate-vue-frontend`
unless the repository variable `SPEC_SIBLING_REPO` names another; a private frontend also needs a
`SPEC_SIBLING_TOKEN` secret that can read it. A copy with no paired frontend deletes that job.

### 2 · Choose the tier you start from {#choose-the-tier}

The project is three tiers in two repositories ([Branches and forks](../understand/branches-and-forks.md)):
empty and core are the `main` and `core` branches of `boilerplate-node-backend`, and the shop is `poc-shop-backend`.
Start from the tier that already holds what you want, so there is nothing to remove:

| Tier  | You get                                                                      |
| ----- | ---------------------------------------------------------------------------- |
| empty | The framework and `notes`, the module to copy. No feature module.            |
| core  | The empty tier plus the platform modules every deployment keeps.             |
| shop  | Core plus the demo shop: products, orders, payments, notifications and more. |

Starting from a tier that carries more than you need? Delete a module by hand, the way
[Remove a module](./module-removal.md) describes: `npm uninstall` the module's own packages, then the folder, `npm run regenerate`, then what
`npm run complete` still names.

```bash
npm run regenerate     # rebundle the contract, regenerate the typed client and every doc page
npm run ts-check        # see exactly what is left
```

### 3 · Next: build your own domain

Once your tier gives you a green `npm run complete`,
the `core` modules are what every deployment of this boilerplate keeps, whatever it
becomes next.

**The module to copy is `notes`.** It is written for exactly that: it is `tier:core`, so every tier
carries it, it depends on no module and sends no mail, and it carries the common capabilities, each in its own
files. It is also the anchor of the core tests, so it SHOULD stay standalone and keep its shape. Do not start from a shop
module: the core tiers do not carry it, and its dependencies stay behind with it.

**Or let the scaffolder start it for you.** `npm run scaffold:module -- <name>` writes a working
`notes`-shaped module, and its docs page, then regenerates —
[Module scaffolder](./module-scaffolder.md) says what it writes and what it leaves to you.
`docs/understand/modules.md#the-module-template` is the shape a new module follows; `docs/build/module-lifecycle.md#adding-a-module` walks through adding one from
nothing, the same way [Remove a module](./module-removal.md) walks through removing one.

## What "the demo" actually is

Every module under `src/modules/` carries a `tier:` tag in its own `module.yaml` —
`tier:empty`, `tier:core` or `tier:shop` (`docs/understand/strategic-ddd.md#4a-core-and-shop`). `core` ships
with every deployment whatever the project becomes; `shop` is the pet-supply e-commerce domain this
boilerplate demos itself with, and nothing else may depend on it —
`.dependency-cruiser.cjs`'s `core-cannot-reach-shop` rule fails closed on that, so "is the
demo actually removable" is an enforced fact, not a claim.

[The module index](../modules/start.md#every-module) lists every module under its tier. It is
generated from each module's own `module.yaml`, so it is never behind.

## What it does not do

Cloning a tier does not give you coverage the tier does not have: a core tier carries no test that
imports a shop module, and the system tests that used the shop as sample data are not there either.
Write them around your own domain if you want that coverage.

**The published contract follows the modules that are left.** The module paths, the tags, the shop's
schemas and the data export's sections all live in the module that owns them, so removing a module
removes them from the bundle, and the bundler's last step drops what nothing references any more.
`shared/contracts/openapi.root.yaml` is left with what no module owns, and `info.title` there is
still `Boilerplate API`: change it, then `npm run regenerate`.

`docs/build/module-lifecycle.md`'s "residue" is what is left over: a test that names a removed
module in a string or a table rather than an import. `ts-check` and the suites name each one.

## Read next

- [Core and shop](../understand/strategic-ddd.md#4a-core-and-shop) — the `tier:` tag, and
  why it is enforced rather than aspirational
- [Module Lifecycle](./module-lifecycle.md) — the manual removal procedure, and the "three piles"
  a deletion's own breakage sorts into
- [Modules](../understand/modules.md) — the module template a new domain follows
- [Contract Fragmentation](./contract-fragmentation.md) — why `shared/contracts/openapi.root.yaml`
  is hand-edited and what "belongs to no module" means
