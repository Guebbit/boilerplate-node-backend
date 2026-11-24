---
type: task
audience: [developer]
---

# Start a New Project

What to do the day this boilerplate stops being a demo shop and starts being YOUR project.

::: warning The honest promise
**Template or clone, strip, no automatic upstream updates.** `npm run demo:remove` deletes the demo
e-commerce domain from your own copy in one command — it does not turn this repo into a package you
`npm update`, and it does not follow future fixes made upstream. A packaged, updatable version of
the core is a later, bigger piece of work;
today, forking and stripping is the whole story.
:::

## Before you start

- A clone of this repository, or a copy made from the template.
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

| Setting                                                  | What it gives you                                                                                               | Why the files cannot do it for you                                                                                                                                                                              |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secret scanning **and push protection**                  | A pushed key or token is flagged, and a push carrying one is refused before it lands                            | A toggle, not a file. Push protection is the half that stops the leak rather than reporting it                                                                                                                  |
| Dependabot alerts and **security updates**               | A vulnerable dependency raises an alert and a fix PR. `.github/dependabot.yml` only schedules _version_ updates | Alerts and security updates are separate switches from the version-update file                                                                                                                                  |
| Private vulnerability reporting                          | The "Report a vulnerability" button that `SECURITY.md` tells finders to use                                     | Without it the policy points at a form that does not exist ([Security](../understand/security.md#reporting-a-vulnerability))                                                                                    |
| Require actions to be pinned to a full-length commit SHA | A workflow that names an action by tag or branch fails. Every `uses:` here is already pinned to a SHA           | A setting, so it only protects the workflows you add later; the ones shipped already comply                                                                                                                     |
| A branch rule on `main` requiring the `ci` check         | The single `ci` job in `.github/workflows/ci.yml` becomes a real merge gate                                     | `ci.yml` only _defines_ the check; nothing makes a merge wait for it until the rule exists. A red push to a tier branch opens or updates one `CI red since <date>` issue per branch, and a green push closes it |

None of this needs a line of code, and nothing here calls GitHub for you: a boilerplate that flipped
settings on your behalf would need a token with admin rights on your repository.

### The paired-frontend job {#ci-pairing}

`ci.yml` checks out the paired frontend to compare contracts. It looks for `Guebbit/boilerplate-vue-frontend`
unless the repository variable `SPEC_SIBLING_REPO` names another; a private frontend also needs a
`SPEC_SIBLING_TOKEN` secret that can read it. A copy with no paired frontend deletes that job.

### 2 · Removing it {#removing-it}

```mermaid
flowchart TD
    Names["read every module.yaml,\ncollect group: shop"] --> Folders["rm -rf each\nsrc/modules/&lt;shop module&gt;"]
    Folders --> Registry["edit src/modules.ts"]
    Registry --> Ops["regenerate drops the\nreap/sweep entries a shop module\nowns from docker/crontab"]
    Ops --> Shared["edit the shared files: the roles' permission sets and the conformance\ncases' rules, the scenario fixtures"]
    Shared --> Scenario["delete the demo catalogue's\nown scenario data; drop the shop's\nhistory-drive step; default scenario\nbecomes blank"]
    Scenario --> Report["delete every test that imports\na deleted module, then print\nwhat changed"]

    classDef step fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef done fill:#dcfce7,stroke:#16a34a,color:#111827;
    class Names,Folders,Registry,Ops,Shared,Scenario step;
    class Report done;
```

```bash
npm run demo:remove
npm run regenerate     # rebundle the contract, regenerate the typed client and every doc page
npm run ts-check        # see exactly what is left
```

`demo:remove` is a real edit of your working tree — run it on a
branch, or after committing whatever you had in progress. It touches:

- **Every `group: shop` module folder and the `group: example` one**, deleted outright — routes,
  model, tests, everything. `example` goes too because it is mounted in production: any staff role can
  create notes, upload a cover and publish (which sends mail and webhooks). Copy it first if you
  want its shape for your own domain; it is also the module [the template page](../understand/modules.md#the-module-template)
  describes.
- **The handful of central files a module folder cannot own by itself**: the module registry
  (`src/modules.ts`). Everything else that names a module is read from disk or from the
  registry — the contract's module paths, the client collections' probes, the test suite's router
  map, the docs index and sidebar — and their order lists are only a preference.
  The account data-export schema is among them: each module declares its section as
  `x-personal-data` in its own `openapi.yaml`, so a removed module takes its section with it.
- **The scheduled jobs a shop module owns** (`reap:orders` and friends) leave with its folder: each is
  declared on the module's own manifest, and `npm run regenerate` rewrites `docker/crontab` without
  them (jobs run through `npm run job <name>`; there are no per-job `package.json` scripts).
- **The removed modules' test doubles** (`scenarios/support/doubles/<module>/`, such as the fake
  payment provider) and the lines that register them. See [Test doubles](./test-doubles.md).
- **The removed modules' permission sets** in `shared/rules/authorization-roles.yaml` (every role's sets)
  and every case in `shared/cases/authorization.cases.yaml` about a subject only a removed module
  declared.
- **Every test that imports a removed module** — or says `// requires-module: <name>`, or
  `// requires-any-module` when none is left — along with any
  test helper or test that imported one of those. The report lists each file it deleted.
- **The demo catalogue's own scenario data** (`scenarios/products.ts`, `scenarios/wishlist.ts`, the
  flows that drive and backdate a shop's order history) — deleted, since none of it means anything
  without a shop.
- **The seed images**: the whole `public/images/seed/` folder (2 MB of photos, thumbnails and
  avatars), the avatar manifest, the `scenario:images` generator and its npm script, and the avatar
  of each seeded user. Nothing core reads that folder. The `shop` scenario keeps seeding its
  core-only fixtures (named accounts, address books, locale entries, a webhook subscription);
  the default scenario becomes `blank` once there is no catalogue left to make `shop` the more
  interesting choice.

### 3 · Next: build your own domain

Once `demo:remove` leaves you with a green `npm run complete`,
the remaining `core` modules are what every deployment of this boilerplate keeps, whatever it
becomes next.

**The module to copy is `example`.** It is written for exactly that: it has its own group, so the
strip leaves it, it depends only on `users`, and it carries every common capability, each in its own
files. It is only an example, so delete it once you have your own domain. Do not start from a shop
module: the strip deletes it, and its dependencies with it.

**Or let the scaffolder start it for you.** `npm run scaffold:module -- <name>` writes a working
`example`-shaped module, its docs page and its registry line, then regenerates —
[Module scaffolder](./module-scaffolder.md) says what it writes and what it leaves to you.
`docs/understand/modules.md#the-module-template` is the shape a new module follows; `docs/build/module-lifecycle.md#adding-a-module` walks through adding one from
nothing, the same way this page walks through removing one.

## What "the demo" actually is

Every module under `src/modules/` carries a `group` in its own `module.yaml` —
`core` or `shop` (`docs/understand/strategic-ddd.md#4a-core-and-shop`). `core` ships
with every deployment whatever the project becomes; `shop` is the pet-supply e-commerce domain this
boilerplate demos itself with, and nothing else may depend on it —
`.dependency-cruiser.cjs`'s `core-cannot-reach-shop` rule fails closed on that, so "is the
demo actually removable" is an enforced fact, not a claim.

[The module index](../modules/start.md#every-module) lists every module under its group. It is
generated from each module's own `module.yaml`, so it is never behind.

## What it does not do

After `demo:remove`, `regenerate`, `ts-check` and the cross-cutting suite pass (and so does the
unit suite). What goes with the shop is
coverage that only existed because the shop did: a test that imported it is deleted whole, and where
that test also covered a core module the shop-dependent cases were already in a file of their
own, so the core cases stay. The exceptions are the **system** tests that used the shop as sample data
throughout (the mailer-template sweep, the analytics port's suite, the write-methods and
request-contract suites) — they go entirely;
rewrite them around your own domain if you want that coverage back.

**The published contract follows the modules that are left.** The module paths, the tags, the shop's
schemas and the data export's sections all live in the module that owns them, so removing a module
removes them from the bundle, and the bundler's last step drops what nothing references any more.
`shared/contracts/openapi.root.yaml` is left with what no module owns, and `info.title` there is
still `Boilerplate API`: change it, then `npm run regenerate`.

`docs/build/module-lifecycle.md`'s "residue" is what is left over: a test that names a removed
module in a string or a table rather than an import. `ts-check` and the suites name each one.

## Read next

- [Core and shop](../understand/strategic-ddd.md#4a-core-and-shop) — the `group` field, and
  why it is enforced rather than aspirational
- [Module Lifecycle](./module-lifecycle.md) — the manual removal procedure this page's
  command replaces, and the "three piles" a deletion's own breakage sorts into
- [Modules](../understand/modules.md) — the module template a new domain follows
- [Contract Fragmentation](./contract-fragmentation.md) — why `shared/contracts/openapi.root.yaml`
  is hand-edited and what "belongs to no module" means
