---
source: tests/support/drain.ts
source_sha256: d7ba2aaae247fb02d6fbe9cbb9b7aa55dca2c567fc04b0a44cb806ae3415b829
context_sha256: 1ab7a52c3b71d1d1ed08c2e8efd743a72a8c8506ec23991a36fe0b149d46c7a2
generated_at: 2026-12-25T00:51:45.990402+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/drain.ts

## Purpose
Test helper that lets the background half of a journey step finish before assertions run. Journeys assert on end states, and some of those are written after the HTTP response. These are outbox rows delivered to listeners, and scheduled sweeps that run on a timer in production. This file settles the outbox and runs named jobs on demand.

## Key elements
- `JOBS` (module-private): a `Map` of job name to job. It is built from `appJobs` plus `resolveJobs(enabledModules)`.
- `runJob(name)`: runs one declared job once, in-process, and returns whatever the job resolves. It throws `Error("no job named <name>")` for an unknown name. The doc comment says it is the same function that `POST /__test/jobs/:name` calls.
- `drain(...jobs)`: calls `settleOutboxNudges()`, then runs each named job in order with `runJob`, then calls `settleOutboxNudges()` again. The second settle delivers whatever the jobs announced.

## Relationships
- `src/app/jobs.ts`: provides `appJobs`, the app-level jobs in the lookup map.
- `src/modules.ts`: provides `enabledModules`, whose jobs are collected via `resolveJobs`.
- `src/kernel/registry.ts`: provides `resolveJobs`, which turns the enabled modules into their job list.
- `src/kernel/outbox.ts`: provides `settleOutboxNudges`, which delivers pending outbox rows.
- Journey tests (`a-key-outlives-its-owner`, `a-persons-script-uses-a-personal-token`, `a-published-note-reaches-its-receiver`, `an-accounts-whole-security-life`): these depend on this file. They use it to wait for background work before asserting.

## Notes
- The job map is built once, when the module loads. It reflects the jobs declared at that point.
- Jobs run sequentially, in the order given.
- Job names are free-form strings, such as `sweep:reservations`. A typo fails loudly rather than being skipped.
