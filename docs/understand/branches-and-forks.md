---
type: concept
audience: [developer, architect]
---

# Branches and forks

The project ships as three linked repositories, one per fork tier. This page is the design: which tier
holds what, where a fix lands, and the one rule that keeps the merges quiet.

::: warning Design, not yet built
Today there is one repository and one tree. The three repositories arrive with the split: the empty and core
repositories are created from the cut trees, and this repository, renamed, becomes the shop.
:::

"Fork tiers" are not the module tiers. The four module tiers (`app`, `modules`, `kernel`, `infrastructure`) sort code
inside one tree: [The four tiers](./modules-tiers.md). Fork tiers sort whole repositories.

## The three fork tiers

```mermaid
flowchart LR
    empty["boilerplate-node-backend<br/>empty"] -- "merge forward" --> core["boilerplate-node-backend-core<br/>the platform"] -- "merge forward" --> shop["&lt;name&gt;-backend<br/>core + the shop"]

    classDef tier fill:#dbeafe,stroke:#2563eb,color:#111827;
    class empty,core,shop tier;
```

| Repository                      | Holds                                                                                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `boilerplate-node-backend`      | The framework, the `notes` module to copy, who runs the site, and one shared admin key as the only sign-in.                            |
| `boilerplate-node-backend-core` | Real sign-in in place of the admin key, plus users and roles, API keys, bot checks, translations, webhooks, audit logs and monitoring. |
| `<name>-backend`                | Core plus everything else: the shop, tasks, notifications, the Zammad help desk. It keeps today's history.                             |

This repository's exact list: [Every module](../modules/start.md#every-module).

The shop's name, `<name>`, is not chosen yet. The frontend follows the same pattern: `boilerplate-vue-frontend`,
`boilerplate-vue-frontend-core` and `<name>-frontend`.

Each repository's `main` is its tier, so CI names no tier ([CI across the tier repositories](../build/fork-tiers.md)).
The empty tier is one fresh commit, core is one commit on top of it, and the shop's history stays in the shop.
The repositories are linked by that history, so a merge forward is an ordinary merge.

`notes` stays in every tier: it is the mold a module is copied from.

## Where a fix lands

A fix lands in **the lowest tier that has the code**, then flows forward.

| The code lives in                   | Fix it in       | It then reaches                 |
| ----------------------------------- | --------------- | ------------------------------- |
| kernel, infrastructure              | empty           | core, then the shop             |
| a core module                       | core            | the shop                        |
| a shop module                       | the shop        | nowhere: it is the last tier    |
| a shared file only a later tier has | that later tier | nowhere: no earlier tier has it |

Core is one commit on top of the empty tier, and the shop is joined to core by one `-s ours` merge, so the
merge base of each pair is the earlier tier's 1.0. A later merge forward therefore never replays the cut.

A deletion in an earlier tier that a later tier still uses is settled once, in the later tier:

1. **The later tier imports code that holds one module's rule:** a change in the later tier first moves that
   code under the module it belongs to. The merge then deletes nothing it needs. This is the default.
2. **The later tier only keeps it, or reads it as plain shared code** (a doc, an asset, a build line, or a
   file no module owns): merge with `--no-commit`, restore the path with `git checkout HEAD -- <path>`, and
   name it in the merge message.
3. **The later tier changed the file since the base:** that is a modify/delete conflict. Resolve it to the
   later tier's copy.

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

| Repository                      | Publishes                                                          |
| ------------------------------- | ------------------------------------------------------------------ |
| `boilerplate-node-backend`      | Nothing.                                                           |
| `boilerplate-node-backend-core` | `boilerplate-node-backend-core:<sha>` and the moving tag `latest`. |
| `<name>-backend`                | `<name>-backend:<sha>` and the moving tag `latest`.                |

`publish-image` (`.github/workflows/ci.yml`) takes the image name from the repository, so the three never
share a name. It fires on a push to `main` where `vars.PUBLISH_IMAGE` is `true`, which the user sets on core
and the shop only. It also needs `vars.IMAGE_REGISTRY`; with it unset the job is skipped.

## Shared code kept with no reader on this tier

Core deletes shared code that nothing on it reads. These stay on purpose, so a fork that builds on core finds them:

| Kept                                                                                                                                                                                                                                                                                                                                                                    | Where                                                                                                                                                          | Why                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Money: `NO_MONEY`, `isIso4217Code`, `formatMoney`, `fitsCurrency`, `addMoney`, `minMoney`, `wholeCount`, `scaleMoney`, `averageMoney`, `subtractMoney`, `scaleMoneyByRate`, `apportion`, `decimalToString`, `moneyPath`, `moneyPlugin`, `MoneyPathOptions`, the config field `currency`, and the contract's `CurrencyCode`, `DecimalAmount`, `NonNegativeDecimalAmount` | `src/domain-primitives/money.ts`, `src/infrastructure/persistence/money-field.ts`, `src/infrastructure/config/fields.ts`, `shared/contracts/openapi.root.yaml` | Money stays in the Shared Kernel (`layers.md`, "The rulebook" point 4); the shared serializer calls the second file for every model |
| Translation: `planTranslations`, `isTranslationPlan`, `writeTranslations`, `readAllTranslations`, `readServedTranslations`                                                                                                                                                                                                                                              | `src/kernel/translation.ts`                                                                                                                                    | The door a fork's translatable module writes through                                                                                |
| The do-not-retry hook: `registerOutcomeUnknownSink`, `requireIdempotencyKey`, `markDoNotRetry`                                                                                                                                                                                                                                                                          | `idempotency.ts`, `response.ts`                                                                                                                                | The sink is only reached through `requireIdempotencyKey`, so the exception carries its chain                                        |
| Access: `accessibleFilter`, `holdsSet`, `isSystemActor`, `requireSessionViaCookie`, `stillSignedInViaCookie` (core's `access`, `users` and `api-keys` modules add `membersHolding`, `findUserIdsByRoles`, `staffContacts`, `assertCanGrant` and `resolveApiKeyCredential`; this tier has none of them)                                                                  | `src/kernel`                                                                                                                                                   | Any app with staff                                                                                                                  |
| General helpers: `dayInZone`, `zonedStartOfDay`, `startOfDayInZone`, `timeZone`, `decimal`, `lessThan`, `environmentCache`, `publicNoCache`, `keyAs`/`keyValues`/`orderedKeyParameters`, `acceptedResponse`, `numbers`/`jsonFields`, `SseStream.end`, `findByIdRaw`, `fromOf`/`canTransition`/`eventsFrom`/`reachableFrom`                                              | `src/domain-primitives`, `src/infrastructure`                                                                                                                  | Useful to any app; each has a test                                                                                                  |
| Calendar: `endOfUtcDay`, `yearInZone`                                                                                                                                                                                                                                                                                                                                   | `src/domain-primitives/time.ts`                                                                                                                                | A deadline printed as a date ends with that date, and a yearly series follows the zone's calendar; both have a test                 |
| The `countries` config field                                                                                                                                                                                                                                                                                                                                            | `src/infrastructure/config/fields.ts`                                                                                                                          | The list twin of `country`, sharing its code check; it has a test                                                                   |
| The `JobData` type                                                                                                                                                                                                                                                                                                                                                      | `src/infrastructure/config/shared-rules/jobs.ts`                                                                                                               | Names the type of one parsed job, so a module need not redeclare it                                                                 |
| Many-key cache calls: `getCacheValues`, `deleteCacheValues`                                                                                                                                                                                                                                                                                                             | `src/infrastructure/adapters/cache.ts`                                                                                                                         | Only the adapter holds the Redis connection, so a module cannot batch its own reads and deletes; each has a test                    |
| `createdOrOk`                                                                                                                                                                                                                                                                                                                                                           | `src/infrastructure/http/response.ts`                                                                                                                          | The "201 if this call created it, else 200" twin of `acceptedResponse`; it has a test                                               |

## Read next

- [CI across the tier repositories](../build/fork-tiers.md): what CI runs in each repository.
- [The four tiers](./modules-tiers.md): the module tiers, not the repositories.
