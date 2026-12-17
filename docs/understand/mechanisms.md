---
type: reference
audience: [developer, architect]
---

# Mechanisms: each module declares, something else collects

A module never edits a shared file or imports its neighbour to add itself to a list. It declares one
thing in its own folder, and a collector gathers every module's declaration. This page is the index
of those pairs, so a developer adding a module (or a tier adding a row) finds the declaration to
write and who reads it.

Three kinds of collector exist, and the last column of each table says which:

- **regenerate**: `npm run regenerate` joins the fragments into one shared file. Edit the fragment,
  never the joined file ([Shared rules](./shared-rules.md)).
- **boot**: the app reads the manifest when it starts (`registerModules` in `src/kernel/registry.ts`).
- **request or event**: the collector asks every declaration each time the thing happens.

## Joined at regenerate

| Mechanism                                    | A module declares                                    | Where                                                                   | Joined by                                                                                                 | Runs                                                 |
| -------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| The module registry                          | its folder, `module.yaml` and `module.ts`            | `src/modules/<m>/`                                                      | `scripts/docs/generate-module-registry.ts`, into `src/modules.generated.ts`                               | regenerate; boot loads the list                      |
| The scenario, fixture and doubles registries | its scenario files and fakes                         | `scenarios/`, `scenarios/support/doubles/<m>/`                          | the same step, into `scenarios/*.generated.ts`                                                            | regenerate, first                                    |
| Permission keys                              | the subjects and actions it owns                     | `authorization.yaml`                                                    | `scripts/contracts/authorization-bundle.ts`                                                               | regenerate; `kernel/permissions.ts` reads it at boot |
| Roles and sets                               | its grants and role sets                             | `authorization-roles.yaml`                                              | `scripts/contracts/authorization-roles-bundle.ts`, into `shared/rules/authorization-roles.generated.yaml` | regenerate; read at boot, and by the frontend        |
| Frontend links                               | the mail links, staff pages and static pages it owns | `frontend-links.yaml`                                                   | the shared-rules step, into `shared/rules/frontend-links.generated.yaml`                                  | regenerate; the paired frontend reads it             |
| Cookies                                      | the cookies it sets                                  | `cookies.yaml` (a module that sets none ships none)                     | the shared-rules step, into `shared/rules/cookies.generated.yaml`                                         | regenerate                                           |
| Module rules                                 | its own table of rules                               | `rules.yaml` and `rules.schema.ts`                                      | the shared-rules generator finds them; nothing lists them                                                 | regenerate; the module's config loads them at boot   |
| API contracts                                | its paths, its domain events, its webhook events     | `openapi.yaml`, `asyncapi.domain-events.yaml`, `asyncapi.webhooks.yaml` | the bundlers, into the root `openapi.yaml` and `asyncapi.yaml`                                            | regenerate                                           |
| Probes                                       | requests a contract cannot ask                       | `probes.ts`                                                             | the contract step, into the generated client collections                                                  | regenerate                                           |

## Collected from the manifest

| Mechanism                            | A module declares                                       | Where                                                           | Collected by                                                                          | Runs                                                      |
| ------------------------------------ | ------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Rate limits                          | its budgets                                             | `rate-limits.ts`, manifest `rateLimits`, and `module.yaml`      | `resolveRateLimits`, read by `infrastructure/http/middlewares/rate-limit.ts`          | every request to a limited route                          |
| Jobs                                 | a scheduled or one-off job                              | manifest `jobs`, and `module.yaml`                              | `resolveJobs`, read by `src/app/process-boot.ts` and `scripts/ops/run-job.ts`         | boot (stale thresholds, schedule); by hand with `run-job` |
| Public events                        | how a domain event looks to a subscriber                | manifest `publicEvents`                                         | `resolvePublicEvents`, read by `kernel/events.ts`                                     | each time the event is emitted                            |
| Image targets                        | a collection that owns pictures                         | manifest `imageTargets`                                         | `resolveImageTargets`, read by `src/app/workers.ts` and `src/app/jobs.ts`             | boot; the image worker                                    |
| Queue consumers                      | a consumer of a queue                                   | manifest `consumers`                                            | `resolveConsumers`, read by `src/app/workers.ts`                                      | boot of the worker process                                |
| Language-neutral reads               | the GET paths whose answer ignores the language         | manifest `languageNeutralReads`                                 | `resolveLanguageNeutralReads`, read by the locale middleware                          | every request                                             |
| Metrics, analytics                   | its counters and its analytics events                   | `metrics.ts`, `analytics.ts`                                    | found by name; each registers onto the shared registry                                | when the module loads                                     |
| Typed settings                       | its config slice                                        | manifest `config`, and `config.ts`                              | `registerModules`, through `kernel/module-config.ts`                                  | boot; a bad value refuses the boot                        |
| Public settings                      | the part of its config the frontend may read            | manifest `publicConfig`                                         | `src/app/config-routes.ts`, for `GET /config`                                         | every request to it                                       |
| Translations                         | its message files                                       | manifest `locales`, a folder                                    | `bootI18n(enabledModuleDirectories('locales'))` in `src/app/boot-rendering.ts`        | boot                                                      |
| Templates                            | its mail and document templates                         | manifest `templates`, a folder                                  | `registerTemplateDirectories`, in the same file                                       | boot, before the first render                             |
| Routes                               | its HTTP mounts, and the ones the worker process serves | manifest `mounts`, `workerMounts`                               | `src/app/security.ts` and `src/app/worker-process.ts`                                 | boot of each process                                      |
| Subscriptions                        | the domain events it listens to                         | manifest `subscribe`, and `onRegistered`                        | `registerModules` calls each one                                                      | boot, once every module is registered                     |
| Re-encryption walk                   | the fields it keeps encrypted                           | manifest `reencrypt`                                            | `scripts/ops/reencrypt.ts`                                                            | by hand, when a key rotates                               |
| Translatable fields                  | the fields of a collection that carry per-language text | manifest `translatables`                                        | `resolveTranslatables`, set into the locales service by `locales/module.ts`           | boot, once every module is registered                     |
| Staff read purposes                  | why a staff read is audited                             | manifest `staffReadPurposes`                                    | `resolveStaffReadPurposes`, set into the audit-logs service by `audit-logs/module.ts` | boot; each staff read                                     |
| Personal data                        | its export section, its eraser, its minimiser           | manifest personal-data entries (`collect`, `erase`, `minimise`) | `account/module.ts` (sections) and `users/module.ts` (erasers, minimisers)            | boot; each export, erasure or minimisation                |
| Figures                              | numbers other modules may show                          | manifest `figures`                                              | `resolveFigures`, set into the observability service by `observability/module.ts`     | boot; each read of the figures                            |
| Shutdown wait, raw-body paths, fakes | see [Extension points](./extension-points.md)           |                                                                 |                                                                                       |                                                           |

## Declared here, read by a tier's module

One resolver in `src/kernel/registry.ts` has no reader on this tier, on purpose
([Extension points](./extension-points.md)). A tier that adds the reader makes it live.

| Mechanism | A module declares | Manifest entry   |
| --------- | ----------------- | ---------------- |
| Sitemap   | the pages it adds | `sitemapSources` |

## How to add yours

1. Find the row. The declaration is one file in your module's folder, or one manifest entry.
2. Write it and run `npm run regenerate`. A joined file changes only when its fragment did.
3. `npm run verify:consistency` fails when a generated file is stale, and when a reference no longer resolves.
4. Each mechanism is explained where its topic lives, and each of these pages already says how a
   module adds its own: [The template and the manifest](./modules-template.md) (the manifest and
   its files; `notes` is the worked copy, and `src/modules/notes/module.ts` lists them),
   [Shared rules](./shared-rules.md) (the joined rules files and a module's own `rules.yaml`),
   [Extension points](./extension-points.md) (the doors no module here uses) and
   [Contract fragmentation](../build/contract-fragmentation.md) (the contracts and probes).

## Read next

- [The template and the manifest](./modules-template.md): what a module declares.
- [Extension points](./extension-points.md): the doors no module of this tier uses.
- [Shared rules](./shared-rules.md): the rules files and how fragments are joined.
