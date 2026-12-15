---
source: tests/support/drain.ts
source_sha256: d7ba2aaae247fb02d6fbe9cbb9b7aa55dca2c567fc04b0a44cb806ae3415b829
context_sha256: 7e6e22eb9881466f26d27dcec065d262445c71403aa22d47f78ef048e5eb6511
generated_at: 2026-12-14T13:25:35.263690+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/drain.ts

## Purpose
Test helper that lets the background half of an integration-test step finish before a journey asserts on end states. Some effects are written after the HTTP response: outbox rows delivered to listeners, and sweeps that run on a schedule in production. This file flushes the outbox and runs named jobs on demand.

## Key elements
- `JOBS` (module-private): a `Map` of every declared job by name, built from `appJobs` plus `resolveJobs(enabledModules)`.
- `runJob(name)`: runs one declared job once, in-process, and returns whatever the job resolves. It throws `Error("no job named <name>")` if the name is unknown. Its doc comment says it is the same function `POST /__test/jobs/:name` calls.
- `drain(...jobs)`: calls `settleOutboxNudges()`, runs each named job in order with `runJob`, then calls `settleOutboxNudges()` again. The second settle delivers whatever the jobs announced.

## Relationships
- `src/app/jobs.ts`: provides `appJobs`, the app-level jobs in the lookup map.
- `src/kernel/registry.ts`: provides `resolveJobs`, which collects the jobs declared by modules.
- `src/modules.ts`: provides `enabledModules`, the set of modules whose jobs are resolved.
- `src/kernel/outbox.ts`: provides `settleOutboxNudges`, which delivers pending outbox rows.
- The two journey tests, `a-published-note-reaches-its-receiver.test.ts` and `an-accounts-whole-security-life.test.ts`, are neighbors in the dependency graph. They sit on the consuming side of this helper, which exists so journeys can assert on end states.

## Notes
- Jobs run sequentially in the order given, not in parallel.
- `JOBS` is built once at module load. Jobs are looked up by their `name`, for example `sweep:reservations`. If two jobs share a name, the later one in the list wins.
- `drain` settles the outbox on both sides of the jobs. Outbox rows pending before the jobs run are delivered first, and rows the jobs create are delivered afterwards.
