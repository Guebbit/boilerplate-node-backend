---
source: src/infrastructure/adapters/job-kinds.ts
source_sha256: f74f18331b02cf2228d9b67f5062455e30ed4a148313e3f47809d35b7d54c976
context_sha256: 31a985f4987afd153d51193174d3e1498bd5eb27a3189102b33c54587084e0fd
generated_at: 2026-12-14T07:42:39.401891+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/job-kinds.ts

## Purpose
Defines what kind of work each job channel carries (`light`, `external`, `heavy`) and which worker role takes which kind. It exists because a single process can't be sized for all three. The standard `worker` handles cheap, I/O-bound jobs with many in flight. `worker-heavy` handles CPU- or memory-heavy jobs one at a time under a memory cap, so a burst of uploads can't starve mail delivery.

## Key elements
- `JOB_KINDS`: readonly tuple `['light', 'external', 'heavy']`, cheapest first.
- `JobKind`: union type derived from `JOB_KINDS`.
- `KINDS_OF_ROLE` (module-private): maps each `WorkerRole` to the kinds it takes. `standard` takes `light` and `external`. `heavy` takes `heavy`.
- `isServedBy(role, consumer)`: returns whether a worker in `role` should take a consumer's jobs, by checking `consumer.kind` against the role's kinds.

## Relationships
- Imports the `WorkerRole` type from `src/infrastructure/runtime/config.ts`. `KINDS_OF_ROLE` is keyed on it, so every role must be mapped.
- The neighbors `src/app/workers.ts`, `src/infrastructure/adapters/job-drain.ts` and `src/kernel/registry.ts` are linked in the dependency graph. The file shows only what it exports, not how they use it. Its header says each consumer declares its own `kind`, which `isServedBy` then reads.
- Covered by `tests/unit/infrastructure/adapters/job-kinds.test.ts` and `tests/integration/job-drain.test.ts`.

## Notes
- Kinds are declared by each consumer, not listed here. A new consumer fails to compile until it has a `kind`, and a module's queue needs no edit in this file.
- No channel uses `light` today.
- The twin backends share channel names but each decides its own sizing. That is not part of this contract.
- Further background is in `docs/understand/rabbitmq.md#job-kinds`.
