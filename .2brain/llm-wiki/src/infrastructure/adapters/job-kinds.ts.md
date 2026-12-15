---
source: src/infrastructure/adapters/job-kinds.ts
source_sha256: f74f18331b02cf2228d9b67f5062455e30ed4a148313e3f47809d35b7d54c976
context_sha256: 31a985f4987afd153d51193174d3e1498bd5eb27a3189102b33c54587084e0fd
generated_at: 2026-12-14T10:33:14.064522+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/job-kinds.ts

## Purpose
Classifies the work carried by job channels into kinds (`light`, `external`, `heavy`) and decides which worker role processes which kind. It exists because one process can't be sized for all three: the standard `worker` handles cheap, I/O-bound jobs with many in flight, while `worker-heavy` handles heavy jobs one at a time under a memory cap, so a burst of uploads can't starve mail delivery.

## Key elements
- `JOB_KINDS`: readonly tuple `['light', 'external', 'heavy']`, ordered cheapest first.
- `JobKind`: union type derived from `JOB_KINDS`.
- `KINDS_OF_ROLE` (module-private): maps each `WorkerRole` to the kinds it takes. `standard` takes `light` and `external`; `heavy` takes `heavy`.
- `isServedBy(role, consumer)`: returns whether a worker in `role` takes a consumer's jobs. `consumer` is anything with a `kind: JobKind`.

## Relationships
- Imports the `WorkerRole` type from `src/infrastructure/runtime/config.ts`. `KINDS_OF_ROLE` is keyed by it, so every role must be mapped.
- Its neighbors `src/app/workers.ts`, `src/infrastructure/adapters/job-drain.ts` and `src/kernel/registry.ts` are linked to it in the dependency graph. The file itself shows only that consumers declare a `kind`, and that `isServedBy` is the check for whether a role handles one.
- Covered by `tests/unit/infrastructure/adapters/job-kinds.test.ts` and `tests/integration/job-drain.test.ts`.

## Notes
- Each consumer declares its own `kind`. A new consumer fails to compile until it has one, and no central per-queue table needs editing here.
- No channel currently uses `light`.
- Kind-to-role mapping is not part of the shared contract between the twin backends. They share channel names but each decides its own sizing.
- Further background is in `docs/understand/rabbitmq.md#job-kinds`.
