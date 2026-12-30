---
type: concept
audience: [developer]
---

# Dependency Vetting

Rules for what earns a place in `package.json`, written down after `@asyncapi/cli` broke all of
them at once: ~446 MB transitive across this repo and the paired frontend, a bundled `npm`, and
opt-out telemetry that fired inside the pre-commit gate on every developer machine. See
[Package Dependencies](../reference/package-dependencies.md) for what actually replaced it.

## Look before you build

Open source first. Before writing anything non-trivial, check whether it already exists:

1. **Already in the repo** — read `package.json` first. Half the "missing" utility is usually a
   dependency we already pay for.
2. **A maintained library** — search npm before designing. Judge it on support, not stars:
   released in the last ~12 months, open issues actually answered, typed (or has `@types/*`),
   a licence we can use ([the licence report](./dependency-audit.md#licence-report) lists what needs a look),
   and a dependency tree that isn't a liability.
3. **Only then write it ourselves** — and say why in one line: nothing exists, everything that
   exists is unmaintained, or the fit is genuinely wrong.

Rules of thumb:

- Prefer one well-supported library over three thin ones, and the standard library or the runtime
  over both — `node:crypto`, `Intl`, `URL`, `AbortSignal` cover more than people expect.
- A tiny, obvious helper is cheaper to own than a dependency. The line is roughly: if it fits in a
  well-tested function and has no edge cases we'd get wrong, write it.

The rules below say how to MEASURE a candidate's tree, telemetry and configurability once it has
passed these.

## The rules

Before any new tool enters this repo, before an upgrade, and again after:

1. **Measure the transitive weight, not the package.** `du -sh node_modules/<scope>` after
   installing. A 2 MB package that pulls 490 MB is a 490 MB package — and if the paired repo
   installs it too, it is a 970 MB package.
2. **Prefer the library to the CLI.** A library you import has a bounded surface. A CLI drags its
   own server, UI, updater and telemetry. `@asyncapi/parser` is fine; `@asyncapi/cli` was a bundle
   of everything the org has ever shipped. When a CLI does something useful, check whether that
   thing is published on its own first — `convert`, `diff` and `optimize` all were.
3. **Grep for telemetry before adding it, and again after upgrading.** `analytics`, `telemetry`,
   `metrics`, `posthog`, `segment`, `newrelic`. **Opt-out telemetry inside a commit gate is
   disqualifying.**
    - Read the condition, not just the call. `@asyncapi/cli` skipped sending when `CI=true` — so
      it never showed up in CI, and fired on every developer machine instead.
4. **Check maintenance on the right channel.** Org health is not package health, and the `latest`
   tag is not project health either: `@asyncapi/modelina` looked abandoned on stable while
   shipping prereleases monthly. Read the release list, not the badge.
5. **Require configurability.** A linter that takes no custom ruleset becomes a linter we route
   around — which means two linters, forever. Already learned once and written down in
   `shared/contracts/spectral.asyncapi.modules.yaml`.
6. **Keep the generated artefact and its `--check` gate in code we own.** Then swapping the
   generator is a script change, not a redesign. This is the property that made the `@asyncapi/cli`
   removal a two-day fix instead of a rewrite, and it should be non-negotiable for any future
   codegen.
7. **Check what lands in `overrides`.** A transitive advisory pin is a signal about the tree above
   it, not just a version fix.
8. **Price a spec-version choice by what it makes us work around.** AsyncAPI 2.x's
   duplicate-message pattern cost this repo a dedupe set in owned code — twice, once per repo — and
   a doc section explaining it. That is the real currency, not the version number.

## Which ones actually mattered here

| Rule                              | Effect                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------- |
| 1 — measure transitive weight     | Would have caught `@asyncapi/cli` at install time                             |
| 3 — grep for telemetry            | Would have caught it at install time                                          |
| 6 — own the artefact and its gate | Is why the removal was fixable at all                                         |
| 4 — check the right channel       | Would have stopped an early draft **over-reacting** once the size was noticed |

Rule 4 is the one worth remembering for its own sake: an early pass at this investigation called
`@asyncapi/modelina` abandoned and recommended ripping it out. It was shipping prereleases monthly.
**Getting the diagnosis right included correcting the alarm, not just raising one.**

## Install scripts: `allowScripts` and `strict-allow-scripts`

A package's `postinstall` runs on every machine that installs it, so the list of packages allowed to
run one is committed, not remembered. Both repos carry it:

| Where                           | What it does                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------- |
| `.npmrc` `strict-allow-scripts` | a script runs only if `package.json` `allowScripts` names the package             |
| `.npmrc` `engine-strict`        | refuses to install on an npm older than `engines.npm` (`>=11.16.0`)               |
| `.npmrc` `allow-scripts-pin`    | `false`: an approval is written by package name, not `name@version`               |
| `package.json` `allowScripts`   | `name: true` allows every version of it; `name: false` denies every version of it |

`.npmrc` `min-release-age=7` also makes npm refuse any version released less than 7 days ago, so a hijacked release is
usually yanked before a local install can reach it; override once with `--min-release-age=0`.

`engine-strict` is what makes the first row true: an older npm does not know
`strict-allow-scripts`, ignores it without a word, and runs every script.

### Why by name, not by version

A `name@version: true` entry fails the install loudly (`ESTRICTALLOWSCRIPTS`) on the next bump,
and dependabot cannot re-approve it. Every grouped bump then died in `npm ci`, and the fix was a
blind approve of the new version. A name-only entry keeps the review where it pays: on a package's
first script.

What still guards a version change:

- the lockfile integrity hash, and the human merge of the bump PR, except for the small dev-tool updates that
  [merge by themselves](#dependabot-policy): there it is CI and the cooldown;
- the 7-day dependabot `cooldown`, plus `.npmrc` `min-release-age=7` for local installs (it does not reach the
  binaries listed under [Pending updates](#pending-updates));
- production installs with `--ignore-scripts` (the `runtime` stage of `docker/Dockerfile`), so no script runs
  in the shipped image whatever `allowScripts` says.

The counter-view: npm's own default and LavaMoat's allow-scripts pin the version, so that a hijacked
release of an approved package cannot run its script. pnpm (`allowBuilds`), Bun
(`trustedDependencies`) and Yarn Berry (`dependenciesMeta.built`) trust by name. The merge reviews
the diff of the lockfile, not of a script, so a per-version pin turned into a click, not a check.

A script that is a no-op without an env flag is denied, not allowed: `@parcel/watcher`'s `install`
only builds when `npm_config_build_from_source` is set, and its binaries arrive as optional
dependencies. The same goes for `protobufjs`: its install script only prints a version-scheme
warning.

`@scarf/scarf`, `@parcel/watcher` and `protobufjs` are name-only `false`, so a version bump stays denied.

### When an install reports a blocked script

1. Read what the script does (`npm view <pkg>@<version> scripts`, then the file in the tarball).
   Telemetry or a download of an unpinned binary is a no (rule 3 above).
2. `npm approve-scripts <pkg>` writes `<pkg>: true` into `allowScripts`. Never `--all`.
   (`npm install-scripts` only exists from npm 11.18; the `engines` floor is 11.16.)
3. Commit the `package.json` change with the lockfile it came from.

### The sibling checkout token

`ci.yml` checks out the paired frontend with `SPEC_SIBLING_TOKEN` when the sibling is private. That
token only ever reads the sibling, so mint it read-only (fine-grained, `Contents: read` on that one
repository). The weekly `pending-updates` run also lists the sibling's pull requests (`gh pr list`), so a
private sibling needs `Pull requests: read` on it too. In `ci.yml` the token sits next to `npm ci` in the same job, and a write-capable token there is a
push credential in reach of every install script.

## What is in `overrides`, and why

Rule 7's worked example. Every entry pins a **transitive** package — a direct dependency gets its
own range bumped instead, so nothing in `dependencies` or `devDependencies` appears here.

| Override                                 | Pins      | Closes                                                                                                                                                           |
| ---------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ip-address`                             | `^10.7.4` | SSRF/trust-boundary advisories under `express-rate-limit`                                                                                                        |
| `jsonpath-plus`                          | `^10.4.0` | two CVSS 9.8 RCEs, reaching us through `@asyncapi/modelina` → `@asyncapi/multi-parser`, which aliases two old `@asyncapi/parser` builds that still ask for `7.x` |
| `lodash`                                 | `^4.18.1` | prototype pollution and `_.template` code injection, via `postman-collection`'s hard pin at `4.17.21`                                                            |
| `@faker-js/faker`                        | `^10.6.0` | `helpers.fake` arbitrary code execution, for `@stoplight/prism-http`, which asks for `^10.4.0` anyway                                                            |
| `postman-collection` → `@faker-js/faker` | `5.5.3`   | nothing — it **re-opens** the advisory above, deliberately. See below                                                                                            |
| `postman-collection` → `semver`          | `^7.8.6`  | GHSA-rfgr-cjwv-66j6: every release pins an old exact `semver`, and it makes one call, `semver.parse`. Remove it when it asks for 7.8.6 or later                  |
| `vitepress` → `vite`                     | `^6.4.6`  | GHSA-p4f5-76q4-ffq7 and the older `vite` / `esbuild` advisories: `vitepress` 1.6.4 asks for `^5.4.14`, which gets no fix. Remove it when `vitepress` 2 is stable |

### The one exception that stays open

`postman-collection` hard-pins `@faker-js/faker` at exactly `5.5.3` and calls the pre-v8
`faker.address.*` API. Forcing it to `10.x` does not degrade — it crashes on import:

```
TypeError: Cannot read properties of undefined (reading 'city')
    at postman-collection/lib/superstring/dynamic-variables.js:171
```

Every published version of `postman-collection`, the latest included, carries that same pin. There
is no upstream fix to wait for, so the scoped override is permanent rather than a placeholder.

What it costs: one `high` advisory, GHSA-qxc2-j82w-r537, that a bare `npm audit` reports and nobody can close, along
the chain `@stoplight/prism-cli` → `prism-http` → `@stoplight/http-spec` → `postman-collection`.

Why that is acceptable here, and the two conditions that would change it:

- **The existing chain is not in any gate.** The `audit` job runs `npm audit --omit=dev --audit-level=moderate` —
  production dependencies only — and every package in that chain is a devDependency. See the
  job's own comment in `.github/workflows/ci.yml` for why it is an alert rather than a gate.
  `dependency-review` is the one gate that reads development packages, but only what a pull request adds or
  moves: a pull request that adds or moves a package with a known `high` advisory, runtime or development,
  fails it, and it is in the `ci` gate ([Dependency review](./dependency-audit.md#dependency-review)).
- **The advisory is not reachable.** `helpers.fake` executes attacker-controlled template strings.
  Prism renders examples out of our own `openapi.yaml`; `npm run test:prism` boots it, asks for
  one route and stops.
- **It would change** if `prism` moved into the production image, or if the chain ever ran against
  a spec this repo does not author.

The alternative — dropping `@stoplight/prism-cli` — closes it at the cost of `test:prism`. Weighed and declined: the smoke test catches
a spec whose examples do not satisfy its own schema, which no other check here does.

Review by: 2027-06-10. Permanent while every `postman-collection` release pins faker 5.5.3.

## CI linters

Three static linters, none an npm dependency, so none is in `scripts/docs/dependency-groups.ts`. Each is one
static binary: it reads files, opens no network connection of its own and installs nothing. The user approved
the first two on 2026-11-25.

| Tool                                                          | Where it runs                                                          | Why this one                                                                                                                                                                          | Vetted                                                                                                                                                                                       |
| ------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [hadolint](https://github.com/hadolint/hadolint) v2.15.1      | `hadolint` job of `ci.yml`, over both Dockerfiles                      | The Dockerfile linter everyone uses (GPL-3.0, a standalone tool, nothing of it ships in an image). Parses the Dockerfile and runs ShellCheck over each `RUN`.                         | Release of 2026-07-31. The pinned sha256 is the one in the release's own `checksums.sha256`. Rules we skip: `docker/.hadolint.yaml`                                                          |
| [kube-linter](https://github.com/stackrox/kube-linter) v0.8.3 | `kube-linter` job of `ci.yml`, over `k8s/base` and `k8s/overlays/kind` | Static, no cluster, reads a Kustomize directory directly. Smaller than kubescape, which scans clusters as well as files; this check needs only files. Apache-2.0, StackRox (Red Hat). | Release of 2026-03-10. It publishes no checksum file: the pinned sha256 is the digest GitHub shows for the asset (a sigstore bundle sits beside it). Checks we skip: `k8s/.kube-linter.yaml` |
| [actionlint](https://github.com/rhysd/actionlint) v1.7.12     | By hand, over the workflows a change touches. Not in CI                | Checks workflow syntax, expressions and shell steps, which no other tool here does. MIT.                                                                                              | Release of 2026-03-30. Fetched with its `actionlint_1.7.12_checksums.txt` (sha256 matched) and run from a scratch directory, never installed.                                                |

A pin is the version plus the sha256, bumped together after reading the release's notes. Neither CI binary is a
Dependabot-watched action, so both are in the weekly `pending-updates` issue (next section).

## Remediation time frames {#remediation-time-frames}

How long a known-vulnerable dependency of this repository may stay in the lockfile. The clock starts when a
fix is **installable**, not when the advisory is published: a fix younger than `min-release-age` in `.npmrc`
(7 days) is not installable yet, so a critical or high fix may be installed with
`npm install <pkg> --min-release-age=0`. Nothing else overrides that setting.

| Severity       | Fixed within                            | How                                                                                                             |
| -------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| critical, high | 7 days of the fix being installable     | `--min-release-age=0` allowed for this one case                                                                 |
| moderate       | 30 days                                 | the normal install                                                                                              |
| low            | 90 days                                 | the normal install                                                                                              |
| no fix exists  | a written exception with an expiry date | like [Grype](https://github.com/anchore/grype)'s `known-until`: the entry names the advisory, why, and the date |

- Severity is the advisory's own (`npm audit`, GitHub). GitHub's "moderate" is the "medium" of the
  [deployer's windows](../operate/deploy-and-rollback.md#remediation-windows).
- General updates, with no advisory, ride the weekly `pending-updates` issue ([below](#pending-updates)).
  There is no quarterly review and no KEV feed.
- A component past its window is a finding: it is fixed or it gets the written exception.

### Exceptions with no fix yet

| Package                                                                                                                                                                                                              | Advisory                                                                                                                                                                      | Why it is acceptable                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Review by  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `ajv` 5.5.2, 6.5.2 (`@asyncapi/modelina`); `glob` 10.5.0, 13.0.7 (`jest`); `minimatch` 9.0.9, 10.2.6 (`jest`, `@stryker-mutator/core`, `nodemon`); `uuid` 8.3.2 (`postman-collection`, under `@stoplight/prism-cli`) | ajv: GHSA-v88g-cgmw-v5xw, GHSA-2g4f-4pwh-qvx6; glob: GHSA-3g3m-2fjr-6pw4, GHSA-qxr8-q827-836c; minimatch: GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4; uuid: GHSA-w5hq-g745-h8pq | Build and test tools only, outside the production audit. `ajv`: neither copy is ever loaded (`parserapiv2` declares the RAML libraries that hold them and imports neither). `glob`: 3g3m needs an `AbortSignal`, and `test-exclude` (10.5.0) passes none; qxr8 needs a crafted `ignore` pattern, and `jest` (13.0.7) passes none. `minimatch`: g3hv needs a crafted pattern, and ours come from our Jest, Stryker and nodemon settings and our code; c859 needs `escape()`, which these tools never call. `uuid`: needs `v3`, `v5` or `v6`; only `v4` is called. Ends when the parents ask for a repaired copy (`nodemon` 3.1.15 already does, installable from 2027-01-04). | 2027-03-10 |
| Go and `golang.org/x/net` in `restic` 0.20.0 (backup image)                                                                                                                                                          | GO-2026-7051, GO-2026-7052, GO-2026-7037, GO-2026-7038                                                                                                                        | They can slow or stop a run, not read or change data. 7038 is reachable: the repository login of one client (an installation that backs up to the second machine) is enough to add a key file that the clean-up and a restore read. 7052 does not apply (no reverse proxy inside). Ends with a restic release built with Go 1.27.5 and x/net 0.64.0.                                                                                                                                                                                                                                                                                                                         | 2027-02-14 |
| Go and `golang.org/x/net` in `mongodump`/`mongorestore` 100.20.1 (backup image)                                                                                                                                      | GO-2026-7051, GO-2026-7052, GO-2026-7037, GO-2026-7038                                                                                                                        | They can slow or stop a run, not read or change data; no path found in our commands. Ends with a mongo-tools release built with Go 1.27.5 and x/net 0.64.0.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 2027-02-14 |
| `golang.org/x/net` in `rclone` 1.76.1 (backup image)                                                                                                                                                                 | GO-2026-7051                                                                                                                                                                  | It can slow a run; no path found in our commands. Ends with an rclone release that has x/net 0.64.0 (1.77 is planned for 2027-02-05).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 2027-02-14 |

The prism chain's exception, with its own review date, is [above](#the-one-exception-that-stays-open).

An accepted alert is also closed on GitHub ("dismissed", tolerable risk) with a link to its row; it does not come back by
itself, the row's date does.

## Dependabot policy

`.github/dependabot.yml` is the one place the update cadence lives. Every ecosystem runs on the pair's Tuesday
(07:05 UTC, [the calendar](./fork-tiers.md)), so a week's pull requests arrive together, after the Friday scans.
Small updates of what our checks really test merge by themselves; the rest waits for a person.

```mermaid
flowchart LR
    PR["Dependabot pull request"] --> G{"group tested-images<br/>or dev-minor-patch?"}
    G -->|"no"| You["a person merges"]
    G -->|"yes"| S{"every update<br/>minor or patch?"}
    S -->|"no"| You
    S -->|"yes"| R{"main requires<br/>ci and pr-title?"}
    R -->|"no"| Stop["the job fails,<br/>nothing merges"]
    R -->|"yes"| M["GitHub merges it<br/>once both are green"]

    classDef ok fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef wait fill:#fef3c7,stroke:#d97706,color:#111827;
    class M ok;
    class You,Stop wait;
```

| Group                                          | Holds                                                                                                                                                                    | Merges itself |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| `tested-images`                                | Backend: Redis, Garage, Loki, rclone, Node, Go, Ubuntu. Frontend: Node, `nginx-unprivileged`                                                                             | yes           |
| `dev-minor-patch`                              | Every dev tool not named below                                                                                                                                           | yes           |
| `other-images`, `k8s-images`                   | Every other image, and all Kubernetes ones                                                                                                                               | no            |
| `build-tools`                                  | What writes or builds the code we ship: the generators, `vite` and its plugins, the docs site's `vitepress` and `mermaid`, and what they load. A hijacked one would ship | no            |
| `browser-tools` (frontend)                     | Lighthouse and `puppeteer-core`: moved apart, the type check fails                                                                                                       | no            |
| `runtime-minor-patch`, `dev-majors`, `actions` | The app's own packages; dev-tool majors; the Actions, which GitHub lets no job of ours merge                                                                             | no            |
| none: it comes alone                           | A security update, a runtime or image major, an image rebuilt under the same version, mongo, `sharp`, the frontend's `cypress` (it moves with its pinned image)          | no            |

- **The rule for an image.** It is in `tested-images` only when a job in `ci`'s `needs:` starts the version pinned
  here; `dependabot.yml` names the job beside it. A new image lands in `other-images` until somebody moves it. A job
  that stops starting an image takes it off the list in the same change.
- **How it merges.** `dependabot-automerge.yml`: one job reads the group and the size
  ([`fetch-metadata`](https://github.com/dependabot/fetch-metadata), GitHub's own, MIT, pinned by SHA) and can write
  nothing; a second one holds the key and turns on GitHub's auto-merge. A push on top of Dependabot's commit turns
  it off again.
- **What it does not promise.** "Started" is not "fully tested": Redis's deeper tests (`replicas`) run only where the
  `account` module is. A hijacked release that passes the tests enters after its 7 days. The merge starts no run on
  `main`: the next push does.
- **Before a push**, `git fetch` and merge `origin/main`: GitHub's `main` may have moved by itself.
- **Cooldown.** Every ecosystem waits 7 days after a release; npm majors wait 30 (`semver-major-days` works for npm
  only). Security updates ignore both, but GitHub makes none for images: an image's fix is an ordinary update. An
  image outside Docker Hub gets no wait, because Dependabot has no date for it.
- **Held on purpose**, each with its reason in the file: `mongodb` (follows mongoose), `@stoplight/spectral-rulesets`
  1.23, and `typescript` 7 ([why](./pending-major-upgrades.md#typescript-7)).
- **A mongo patch** comes alone and stays red until `config.mongodbMemoryServer.version` in `package.json` moves with
  it (`tests/cross-cutting/mongo-version-pin.test.ts`).

### Switching it on, and off {#dependabot-automerge-switch}

Once per repository, in this order, after the workflow is on GitHub's `main`:

1. Settings, General, "Pull Requests": tick **Allow auto-merge**.
2. Settings, Rules, Rulesets, **New branch ruleset**. Name `main`; enforcement **Active**; bypass list: add
   **Repository admin**, "Always allow" (without it GitHub refuses your own pushes to `main`); target: **Include
   default branch**. Tick **Require status checks to pass**, add `ci` and `pr-title`, and pick **GitHub Actions** as the
   source of each, so no other app can report them. Leave "Require branches to be up to date before merging"
   unticked: each merge would hold back the other pull requests. Create.
3. Settings, Secrets and variables, Actions, Variables: add `DEPENDABOT_AUTOMERGE` = `true`. Always last: it wakes the
   workflow, and with no required check GitHub would merge at once.
4. Pull requests opened before that were skipped: comment `@dependabot rebase` on each one that should merge by itself.

Off, in this order: delete the variable; press "Disable auto-merge" on each pull request already waiting; the ruleset
last, if at all, because without it a waiting pull request would merge at once.

## Pending updates

Dependabot moves a package or an image tag. It does not see a version written in an `ARG`, an `env:` entry
or a shell variable, and it never reads a workflow's `container:` image. Two things close that gap, with no
tool beyond Dependabot and `gh`:

| What                                                                                          | How it is watched                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every image a CI service container or a test starts                                           | Read from the compose files (`images` job of `ci.yml`, `tests/support/compose-image.ts`; `boilerplate-vue-frontend/.github/workflows/e2e-live.yml` reads the backend's compose). Dependabot's `docker-compose` entry watches those.                                                          |
| restic, rclone, supercronic, mongo-tools, kind, kubectl, Envoy Gateway, hadolint, kube-linter | The weekly `pending-updates` workflow compares each pin with its upstream release.                                                                                                                                                                                                           |
| The outside-scan images (ZAP, testssl)                                                        | The same workflow, from `.github/workflows/outside-scan.yml`. ZAP is pinned to a release; testssl publishes only a floating minor tag, so a row means a new minor and the digest is refreshed by hand. nmap is installed from the runner's Ubuntu archive (no official image, so no digest). |
| The frontend's `cypress/included` image                                                       | The same workflow (`boilerplate-vue-frontend/.github/workflows/lighthouse.yml` and `boilerplate-vue-frontend/.github/workflows/visual.yml`).                                                                                                                                                 |

The workflow keeps **one** issue, labelled `pending-updates`, in this repository. It starts with the critical holes the
last Friday [image scan](./image-scan.md#the-report) found in other people's images, and says for each image if an update
is waiting: nothing else tells you, because those images never turn the scan red. What it cannot tell is written as "Not
known", never as none: an image the scan left no report for, or a pull request whose text it cannot read. Then it
lists the open Dependabot pull requests of both repositories, first the groups that merge by themselves where
[automatic merging is on](#dependabot-automerge-switch) (there, one still open has a red or running check; elsewhere
they wait for a person), then the security updates that wait for a person, then the rest; and the binaries that are
behind, with the release date. It is rewritten every Friday (02:52 UTC; core's run follows at 02:57) and never
closed: a quiet week reads `Nothing pending (checked YYYY-MM-DD)`. It lands in GitHub notifications, not in mail.

The issue also carries a table of the CI jobs that run at 50 % of their `timeout-minutes` or more, over the
last 10 successful runs of this repository and the paired frontend, the 75 % ones flagged
(`scripts/ci/timeout-headroom.ts`, run by the workflow's `headroom` job, which has no write permission). A cap is
sized on the largest tier, so a flagged job is raised before it fails, not after: the shop's `container-gate` ran
into its old 120 minutes.

- kubectl is compared inside its own minor (the pinned node allows one minor of skew), so a new minor is a
  decision, not a row.
- mongo-tools has no GitHub releases, so its tags are read.
- Run it by hand, writing nothing: `bash scripts/security/pending-updates.sh --print`.
- A bump is still by hand: version and checksum together, from the release's own checksum file, after its notes.
- Bumping restic, mongo-tools or rclone also takes its lines out of `.github/grype/backup-known.yaml` and its row out of
  [the exceptions](#exceptions-with-no-fix-yet), by hand. Nothing notices a line left over after a bump, or a listed
  hole raised to critical.

## If a rule keeps getting skipped

Optional, and only worth it once the rules above have actually been ignored more than once:

- A `check:dependency-weight` script asserting no scope in `node_modules` exceeds a stated budget,
  with an allowlist carrying a reason per entry — the `FRONTEND_PAIRING` idiom.
- A `check:no-telemetry` grep over `node_modules` for the strings in rule 3.

Write the page first and see whether it holds. A gate over `node_modules` is noisy, and as of this
page's writing, this is the first time in the repo's life the rules here were broken.

## Read next

- [Package Dependencies](../reference/package-dependencies.md)
- [AsyncAPI Workflow](asyncapi-workflow.md)
