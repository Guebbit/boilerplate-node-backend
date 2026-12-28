---
type: concept
audience: [developer, architect]
---

# Branches and forks

The project ships three fork tiers in two repositories: empty and core are the `main` and `core` branches of
`boilerplate-node-backend`, and the shop is `poc-shop-backend`, a fork of core. This page is the design: which
tier holds what, where a fix lands, and the one rule that keeps the merges quiet.

"Fork tiers" are not the module tiers. The four module tiers (`app`, `modules`, `kernel`, `infrastructure`) sort code
inside one tree: [The four tiers](./modules-tiers.md). Fork tiers sort whole trees.

## The three fork tiers

```mermaid
flowchart LR
    empty["boilerplate-node-backend<br/>main: empty"] -- "merge forward" --> core["boilerplate-node-backend<br/>core: the platform"] -- "merge forward" --> shop["poc-shop-backend<br/>core + the shop"]

    classDef tier fill:#dbeafe,stroke:#2563eb,color:#111827;
    class empty,core,shop tier;
```

| Where                              | Holds                                                                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `boilerplate-node-backend`, `main` | The framework, the `notes` module to copy, who runs the site, and one shared admin key as the only sign-in.                            |
| `boilerplate-node-backend`, `core` | Real sign-in in place of the admin key, plus users and roles, API keys, bot checks, translations, webhooks, audit logs and monitoring. |
| `poc-shop-backend`                 | Core plus everything else: the shop, tasks, notifications, the Zammad help desk. It keeps the whole history.                           |

This repository's exact list: [Every module](../modules/start.md#every-module).

The frontend follows the same pattern: `boilerplate-vue-frontend` (`main` and `core`) and `poc-shop-frontend`.

In `boilerplate-*`, `main` is empty and `core` is core; in `poc-shop-*`, `main` is the shop. The three share one
history, so a merge forward is an ordinary merge; core reaches the shop through a second remote. What CI does
where: [CI across the tier repositories](../build/fork-tiers.md).

`notes` stays in every tier: it is the mold a module is copied from.

## Where a fix lands

A fix lands in **the lowest tier that has the code**, then flows forward.

| The code lives in                   | Fix it in       | It then reaches                 |
| ----------------------------------- | --------------- | ------------------------------- |
| kernel, infrastructure              | empty           | core, then the shop             |
| a core module                       | core            | the shop                        |
| a shop module                       | the shop        | nowhere: it is the last tier    |
| a shared file only a later tier has | that later tier | nowhere: no earlier tier has it |

After a merge into core, `git diff --stat main core -- src scripts shared ':!src/modules'` lists the shared files the two
tiers hold differently: one that no core module needs was fixed on the wrong tier, and goes back to empty.

Each tier is joined to the one below by one `-s ours` merge (the seal), so a later merge forward never replays
the cut.

A deletion in an earlier tier that a later tier still uses is settled once, in the later tier:

1. **The later tier imports code that holds one module's rule:** a change in the later tier first moves that
   code under the module it belongs to. The merge then deletes nothing it needs. This is the default.
2. **The later tier only keeps it, or reads it as plain shared code** (a doc, an asset, a build line, or a
   file no module owns): merge with `--no-commit`, restore the path with `git checkout HEAD -- <path>`, and
   name it in the merge message.
3. **The later tier changed the file since the base:** that is a modify/delete conflict. Resolve it to the
   later tier's copy.

## Keeping a fork up to date

A fork shares core's history, so taking core's later work is an ordinary merge. That holds for a project made by
clone or fork, not by a template copy: a template copy has no shared history, and the merge refuses. Every pull you skip makes the
next one larger, and leaves the holes core has closed since open in yours.

```mermaid
flowchart LR
    Look["1 · look<br/>what you lack"] --> Merge["2 · merge<br/>on a branch"] --> Settle["3 · settle<br/>deletions, then conflicts"] --> Rebuild["4 · rebuild<br/>generated files"] --> Test["5 · test<br/>the pair together"]

    classDef step fill:#dbeafe,stroke:#2563eb,color:#111827;
    class Look,Merge,Settle,Rebuild,Test step;
```

Do steps 1 to 4 on the backend, then on its paired frontend, which has its own core. The commands name
`boilerplate/core`; a fork of empty reads `boilerplate/main`.

### 1 · Look first

```bash
git remote add boilerplate <url of the boilerplate repository>   # once
git config rerere.enabled true                                   # once: git repeats a conflict you solved before
git fetch boilerplate
git rev-list --count --no-merges main..boilerplate/core          # how many commits you lack
git log --no-merges --format='commit %h %s%n%b' main..boilerplate/core | sed -nE '/^commit /p; /^(Security|Fork):/,/^$/p'
```

The last command prints each commit with the two lines it may end with:

| Line                          | It says                              | What you do                        |
| ----------------------------- | ------------------------------------ | ---------------------------------- |
| `Security: <what it closes>`  | This change closes a hole            | Take it soon, alone if you have to |
| `Fork: <what a fork must do>` | A step the merge does not do for you | Do it once the merge is resolved   |

Read the other subjects too: git shows conflicting text, never a changed behaviour, and older commits carry
neither line.

### 2 · Merge, never rebase

```bash
git status --short        # must print nothing: commit or stash first
git switch -c pull-core
git merge --no-ff --no-commit boilerplate/core
```

A rebase, a squash or a copied file loses the shared history, and the next pull starts from nothing.

### 3 · Settle the deletions, then the conflicts

Git stops at every file you deleted and core still edits. One line keeps them all deleted; read the list first.

```bash
git status --porcelain | grep '^DU'                                                            # deleted by you, edited by core
git status --porcelain -z | sed -zn 's/^DU //p' | xargs -0r git rm -q --                       # keep them deleted (GNU sed)
git diff --cached --name-only --no-renames --diff-filter=A | cut -d/ -f1-3 | sort | uniq -c    # what core added, by folder
git rm -rqf <folder>                                                                           # one you had deleted, and that came back
git diff --name-only --diff-filter=U                                                           # the conflicts left for you
```

Two gaps to check by hand:

- **You moved the code before deleting its file.** Core's change to that file is dropped with it: bring it to
  the new place, above all when its commit has a `Security:` line.
- **Core moved code into a folder you deleted.** The type check finds the missing import, but not a missing page.

### 4 · Rebuild what is generated

Never merge a generated file by hand. For the lock file, take core's and let npm add your packages:

```bash
# the backend
git checkout --theirs package-lock.json   # only when it conflicts
npm install
git add package-lock.json
npm run regenerate -- --no-sync           # leaves the frontend alone

# the frontend, once its own merge has started
npm run sync:frontend                     # run in the merged backend: hands over the contract
git checkout --theirs package-lock.json   # only when it conflicts
npm install                               # rebuilds the client, also when the hand-over could not
git add package-lock.json
```

Without `--no-sync` the backend writes into tracked files of the frontend, and git then refuses the frontend's
merge.

Then do what the `Fork:` lines ask, `git add` what you settled and rebuilt, and commit the merge.

Compare `.github/dependabot.yml` with your own after every pull: with a schedule of your own, git can merge half of
core's file in without a conflict, and `check:workflows` passes on the mix.

### 5 · Test the pair together

A contract, a cookie or a header can change on both sides at once: call neither half done before the two have
run together ([Keeping the pair in step](../build/pairing-and-ports.md#keeping-the-pair-in-step)).

### Stray cheaply

What you add almost never conflicts: only when core later adds a file at the same path. What you edit or delete in a shared file can conflict at every pull.

| You want                       | Cheap                                                              | Costly                                          |
| ------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------- |
| A feature of your own          | A new module, new files                                            | Edits spread over shared files                  |
| A part gone                    | [Remove the whole module](../build/module-removal.md)              | Deleting single shared files                    |
| Shared code to act differently | Its configuration, or a module that extends it                     | Rewriting, renaming or reformatting it          |
| A fix in shared code           | Fix it in the boilerplate, then pull ([above](#where-a-fix-lands)) | A private fix that core later makes its own way |

### Three ways to live

| Way                   | When                                                | How                                                                               |
| --------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------- |
| Follow every batch    | The project is alive                                | The five steps, each time core has moved                                          |
| Catch up in steps     | Too many conflicts for one careful review           | `git merge --abort`, then merge core's own merge commits one by one, oldest first |
| Take `Security:` only | You no longer want core's features, or cannot merge | Cherry-pick the marked commits, oldest first                                      |

```bash
# in steps: the list, then `git merge --no-ff <sha>` for each, and boilerplate/core itself last
git log --merges --first-parent --reverse --format='%h %s' main..boilerplate/core
# security only: the list, then `git cherry-pick -x <sha>` for each
git log --no-merges --reverse --format='%h %s' --grep='^Security:' main..boilerplate/core
```

A picked fix may need an earlier commit you did not take, so run the tests after each one. The list keeps showing
a commit you already picked, because your copy has another id: `git log --grep='cherry picked from'` shows which
you have. A full merge stays possible later.

## No shop words in core modules

Core modules carry no shop words: purchase holds and the own-order audit flag belong to `orders`.
Shop behaviour lives in a shop module that extends the core one through its contract.

What keeps this true:

- **Imports** are checked by `tsc` and by the dependency wall, which is keyed on each module's `tier:` tag.
- **Words** are kept out by review and the DDD audit's tier-words class (D9,
  `scripts/audit/ddd-drift/SKILL.md`). No check greps for them.
- **Examples** stay allowed when they are worded as examples.

Why: a fix in a mixed module cannot land in the lowest tier. In a simulation made during the decision,
6 of 9 fixes placed in mixed core modules conflicted when merged forward. GitLab reached the same
conclusion the other way round and merged its two editions into one codebase:
[Why GitLab uses one codebase for Community & Enterprise](https://about.gitlab.com/blog/2019/08/23/a-single-codebase-for-gitlab-community-and-enterprise-edition/).

## Image names

| Where                                       | Publishes                                             |
| ------------------------------------------- | ----------------------------------------------------- |
| `boilerplate-node-backend` (`main`, `core`) | Nothing.                                              |
| `poc-shop-backend`                          | `poc-shop-backend:<sha>` and the moving tag `latest`. |

`publish-image` (`.github/workflows/ci.yml`) takes the image name from the repository, so the shop's never
shares a name with another. It fires on a push to `main` where `vars.PUBLISH_IMAGE` is `true`, which the user sets
on the shop's repositories only. It also needs `vars.IMAGE_REGISTRY`; with it unset the job is skipped.

## Shared code kept with no reader on this tier

Core deletes shared code that nothing on it reads. These stay on purpose, so a fork that builds on core finds them:

| Kept                                                                                                                                                                                                                                                                                                                                                                                       | Where                                                                                                                                                                                                             | Why                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Money: `NO_MONEY`, `isIso4217Code`, `formatMoney`, `fitsCurrency`, `addMoney`, `minMoney`, `wholeCount`, `scaleMoney`, `averageMoney`, `subtractMoney`, `scaleMoneyByRate`, `apportion`, `decimalToString`, `decimalPath`, `decimalPlugin`, `DecimalPathOptions`, `moneyPath`, the config field `currency`, and the contract's `CurrencyCode`, `DecimalAmount`, `NonNegativeDecimalAmount` | `src/domain-primitives/money.ts`, `src/infrastructure/persistence/decimal-field.ts`, `src/infrastructure/persistence/money-field.ts`, `src/infrastructure/config/fields.ts`, `shared/contracts/openapi.root.yaml` | Money stays in the Shared Kernel (`layers.md`, "The rulebook" point 4); the shared serializer calls both persistence files for every model. The general decimal field has no reader on empty or core, by choice |
| Translation: `planTranslations`, `isTranslationPlan`, `writeTranslations`, `readAllTranslations`, `readServedTranslations`                                                                                                                                                                                                                                                                 | `src/kernel/translation.ts`                                                                                                                                                                                       | The door a fork's translatable module writes through                                                                                                                                                            |
| The do-not-retry hook: `registerOutcomeUnknownSink`, `requireIdempotencyKey`, `markDoNotRetry`                                                                                                                                                                                                                                                                                             | `idempotency.ts`, `response.ts`                                                                                                                                                                                   | The sink is only reached through `requireIdempotencyKey`, so the exception carries its chain                                                                                                                    |
| `idempotencyKeyWithout`                                                                                                                                                                                                                                                                                                                                                                    | `idempotency.ts`                                                                                                                                                                                                  | For a keyed route whose answer carries a one-time secret, so the ledger never holds it; no route on `main` uses it                                                                                              |
| Access: `accessibleFilter`, `holdsSet`, `isSystemActor`, `requireSessionViaCookie`, `stillSignedInViaCookie` (core's `access`, `users` and `api-keys` modules add `membersHolding`, `findUserIdsByRoles`, `staffContacts`, `assertCanGrant` and `resolveApiKeyCredential`; this tier has none of them)                                                                                     | `src/kernel`                                                                                                                                                                                                      | Any app with staff                                                                                                                                                                                              |
| Credential kinds: `isAuthOrOwnerToken`, `mayHoldOnCredential`, the `personal_token` kind and its `pat_` prefix, `AuthContext.tokenRules` and the per-kind mark `credential: { notFor }`                                                                                                                                                                                                    | `src/kernel`, `src/types/auth-context.ts`                                                                                                                                                                         | The door a personal-token module registers through; core's `personal-tokens` module is its first caller, and this tier has none                                                                                 |
| Session epoch: `AuthContext.sessionEpoch`, `CallerContext.sessionEpoch` and `SessionEndedError`                                                                                                                                                                                                                                                                                            | `src/types/auth-context.ts`, `src/infrastructure/http/errors.ts`                                                                                                                                                  | The door an account module uses to refuse a write whose session ended meanwhile; this tier has no account module, so nothing sets or throws them                                                                |
| General helpers: `dayInZone`, `zonedStartOfDay`, `startOfDayInZone`, `timeZone`, `decimal`, `lessThan`, `environmentCache`, `publicNoCache`, `keyAs`/`keyValues`/`orderedKeyParameters`, `acceptedResponse`, `numbers`/`jsonFields`, `SseStream.end`, `findByIdRaw`, `fromOf`/`canTransition`/`eventsFrom`/`reachableFrom`, and the test helper `sendTwice`                                | `src/domain-primitives`, `src/infrastructure`, `tests/support/replay.ts`                                                                                                                                          | Useful to any app; each has a test, but `sendTwice`, itself a test helper                                                                                                                                       |
| Calendar: `endOfUtcDay`, `yearInZone`                                                                                                                                                                                                                                                                                                                                                      | `src/domain-primitives/time.ts`                                                                                                                                                                                   | A deadline printed as a date ends with that date, and a yearly series follows the zone's calendar; both have a test                                                                                             |
| The `countries` config field                                                                                                                                                                                                                                                                                                                                                               | `src/infrastructure/config/fields.ts`                                                                                                                                                                             | The list twin of `country`, sharing its code check; it has a test                                                                                                                                               |
| The `JobData` type                                                                                                                                                                                                                                                                                                                                                                         | `src/infrastructure/config/shared-rules/jobs.ts`                                                                                                                                                                  | Names the type of one parsed job, so a module need not redeclare it                                                                                                                                             |
| Many-key cache calls: `getCacheValues`, `deleteCacheValues`                                                                                                                                                                                                                                                                                                                                | `src/infrastructure/adapters/cache.ts`                                                                                                                                                                            | Only the adapter holds the Redis connection, so a module cannot batch its own reads and deletes; each has a test                                                                                                |
| `createdOrOk`                                                                                                                                                                                                                                                                                                                                                                              | `src/infrastructure/http/response.ts`                                                                                                                                                                             | The "201 if this call created it, else 200" twin of `acceptedResponse`; it has a test                                                                                                                           |

## Read next

- [CI across the tier repositories](../build/fork-tiers.md): what CI runs in each repository.
- [The four tiers](./modules-tiers.md): the module tiers, not the repositories.
