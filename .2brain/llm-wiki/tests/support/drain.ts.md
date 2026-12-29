---
source: tests/support/drain.ts
source_sha256: d7ba2aaae247fb02d6fbe9cbb9b7aa55dca2c567fc04b0a44cb806ae3415b829
context_sha256: 054f245d8f9f18a84bb8d70ddf874cc155b86971b79be5878136e6ec3af5588d
generated_at: 2026-12-29T06:43:02.712239+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/drain.ts

## Purpose
Test helper that lets the background half of an integration-test step finish before a journey asserts on end states. Some effects happen after the HTTP response: outbox rows delivered to listeners, and scheduled sweeps that run on a timer in production. This file settles the outbox and runs named jobs on demand.

## Key elements
- `JOBS` (module-private): a `Map` of every declared job by name, built from `appJobs` plus `resolveJobs(enabledModules)`.
- `runJob(name)`: runs one declared job once, in-process, and returns whatever the job resolves. It throws `Error("no job named <name>")` if the name is unknown. Its doc comment says this is the same function `POST /__test/jobs/:name` calls.
- `drain(...jobs)`: calls `settleOutboxNudges()`, then runs each named job in order with `runJob`, then calls `settleOutboxNudges()` again so anything the jobs announced is delivered.

## Relationships
- `src/app/jobs.ts`: provides `appJobs`, which are the app-level jobs in `JOBS`.
- `src/modules.ts`: provides `enabledModules`, which is passed to `resolveJobs`.
- `src/kernel/registry.ts`: provides `resolveJobs`, which turns the enabled modules into their job list.
- `src/kernel/outbox.ts`: provides `settleOutboxNudges`, which delivers pending outbox rows.
- The integration journey tests (`a-key-outlives-its-owner`, `a-persons-script-uses-a-personal-token`, `a-published-note-reaches-its-receiver`, `an-accounts-whole-security-life`, `an-address-nobody-confirmed`) are neighbors in the dependency graph. They are the consumers of this helper, using it to let background work finish between steps.

## Notes
- Job names are looked up as exact strings, for example `sweep:reservations`. A typo fails loudly rather than being skipped.
- Settling runs both before and after the jobs. The first pass flushes pending rows so the jobs see current state. The second delivers rows the jobs emitted.
- `JOBS` is built once at module load. If two jobs share a name, the later one in the list wins.
