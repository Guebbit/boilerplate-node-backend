# Architecture

A map of the repository for someone opening it for the first time. It names where things live and
what must stay true. The reasons and the diagrams are in [`docs/`](docs/index.md); each section
links the page that owns its topic.

## Codemap

| Path                          | What it is                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------ |
| `src/main.ts`, `src/serve.ts` | Process entry points: the HTTP server and its boot sequence.                                     |
| `src/worker.ts`               | Entry point of the background process: queue consumers and jobs.                                 |
| `src/app/`                    | Composition: builds the Express app, mounts routes and middlewares, wires telemetry and workers. |
| `src/kernel/`                 | The small shared vocabulary every module speaks: abilities, events, outbox, registry, config.    |
| `src/infrastructure/`         | Adapters to the outside world: database, cache, broker, mail, security, observability, i18n.     |
| `src/modules/<name>/`         | One folder per domain. Everything the domain owns lives inside it, top to bottom.                |
| `src/domain-primitives/`      | Value types with no owner: money, time, lifecycle.                                               |
| `shared/`                     | Contracts, rules and cases that data files own, and that the paired frontend reads too.          |
| `docs/`                       | The documentation. A page owns each topic; this file only points.                                |
| `scripts/`                    | Generators, audits, ops scripts and the repo's own ESLint rules.                                 |
| `tests/`                      | Tests about the system as a whole. A module's own tests sit in its folder.                       |

Read [Layers](docs/understand/layers.md) for the folder order inside a module and
[Request flow](docs/understand/request-flow.md) for one request from socket to database.

## How a module plugs in

A module is a folder with five public parts. Nothing outside the folder edits another module.

- **Manifest** (`module.ts`, `module.yaml`): its name, what it depends on, its jobs and routes.
  [`npm run regenerate`](docs/build/regenerating.md) discovers it into the registry,
  `src/modules.generated.ts`. See [The module registry](docs/build/module-registry.md).
- **Barrel** (`index.ts`): the only door other modules may use. See
  [Strategic DDD barrel](docs/understand/strategic-ddd-barrel.md).
- **Contract fragments** (`openapi.yaml`, `asyncapi.*.yaml`): the module's slice of the API. The
  root bundles are generated from the fragments. See
  [Contract fragmentation](docs/build/contract-fragmentation.md).
- **Rules and authorization** (`rules.yaml`, `authorization.yaml`): data, checked by a schema.
- **Tests** (`tests/`): the module's own rules, run through the real code.

The generated catalogue of modules is [`docs/reference/src-modules.md`](docs/reference/src-modules.md);
this file lists none, so it cannot go stale. [Modules](docs/understand/modules.md) explains the model,
and [`notes`](docs/modules/notes.md) is the module to copy.

## Invariants

Each line holds in every change. The page linked says why.

- **The contract comes first.** Edit the module's fragment, run `npm run regenerate`, never hand-edit
  a root bundle. [API standards](docs/understand/api-standards.md)
- **Layers point one way.** Infrastructure never imports a module; a module reaches another only
  through its barrel. ESLint and dependency-cruiser refuse the rest.
  [Dependency graph](docs/build/dependency-graph.md)
- **A guarded step is never public.** The function that writes after a permission check stays off the
  barrel. [Strategic DDD barrel](docs/understand/strategic-ddd-barrel.md)
- **One home per rule.** A table or number both backends need lives in `shared/rules/*.yaml`, not in
  code. [Shared rules](docs/understand/shared-rules.md)
- **An event that must not be lost goes through the outbox.** It is written in the same transaction as
  the change that caused it, then delivered at least once. Others use the in-process bus.
  [Outbox](docs/understand/outbox.md)
- **Errors are explicit.** A failure is returned or thrown to the error handler; none is swallowed.
  [Request flow: errors](docs/understand/request-flow-errors.md)
- **Stored data and API clients outlive a release.** Add, never rename or tighten in place; remove the
  old shape one release later, a public endpoint after its retirement window. [Versioning](docs/build/versioning.md)

## Boundaries

- The paired frontend may bend on presentation, never on what this backend refuses.
  [Pairing and ports](docs/build/pairing-and-ports.md)
- Generated files (`*.generated.ts`, the root contract bundles, `api.generated/`) are rebuilt, never
  merged by hand.
- A new dependency is written down in the same change.
  [Dependency vetting](docs/build/dependency-vetting.md)
- This repository edits only itself, with the exceptions in
  [CLAUDE.md](CLAUDE.md#what-this-repository-will-not-do).

## Where to go next

- [Architecture](docs/understand/architecture.md): the big blocks and their boundaries.
- [Reading path](docs/understand/reading-path.md): the order to read the docs in.
- [Run it locally](docs/build/run-locally.md) and [Testing quickstart](docs/build/testing-quickstart.md).
- [CONTRIBUTING.md](CONTRIBUTING.md) for how to submit a change, [CLAUDE.md](CLAUDE.md) for the house rules.
