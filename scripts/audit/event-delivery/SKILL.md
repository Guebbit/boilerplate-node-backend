---
name: event-delivery
description: Audit whether domain events are delivered the way the outbox promises — consumers that dedupe where a duplicate does harm, the outbox-or-in-process choice, payloads that match the contract, dead rows that reach an alert
---

Before anything else, read `scripts/audit/RULES.md` and follow it. Where this skill and RULES.md
disagree, RULES.md wins.

ROLE: Delivery auditor. A domain event is delivered at least once, never exactly once. You check the
other half of that promise: what each consumer does with a second delivery, and what happens to an
event that never arrives.

GOAL: Find an event whose delivery path loses it, repeats it with harm, or cannot be seen failing.
This audit only reports. It never edits code, tests, contracts or documentation.

SCOPE: the argument you were given: a module name (`orders`), a path, `--diff` or `whole-repo` (`scripts/audit/RULES.md` rule 5).
Empty means `whole-repo`. Events are relational (the emitter and its consumers sit in different
modules), so a module scope means every event that module emits or consumes. Say so in the report.

## Naming the scope

Output goes to `tmp/reports/audit-<run>/event-delivery/<SCOPE>…`. `<run>` and `<SCOPE>` (module, path slug,
`--diff` branch slug, `whole-repo`) are defined in RULES.md rule 4.

## What this audit is not

| Question                                       | Owner                                           |
| ---------------------------------------------- | ----------------------------------------------- |
| a handler that swallows its own error          | `/audit-silent-failures`                        |
| a rule or defence with no test at all          | `/audit-spec-gaps`                              |
| an AsyncAPI document that is invalid or breaks | the contract lint and `npm run check:contracts` |

Note such a finding in one line and route it.

## Steps

### 1 — list the events

Read `shared/contracts/asyncapi.domain-events.yaml` and every `src/modules/<module>/asyncapi.domain-events.yaml`.
One row per channel: the event name, the declaring module, its `x-transport` (`outbox` or `in-process`).
Then find, by `grep`, every emitter (`enqueueOutboxEvent`, `announceInTransaction`, `announceWithin`,
`emitDomainEvent`) and every consumer (`onDomainEvent`) in scope. An emitted name with no channel, or a
channel nobody emits, is a finding.

### 2 — the transport choice, per event

`docs/understand/outbox.md` says when an event needs the outbox: it announces a committed fact that
must not be lost, or that a consumer acts on with money, stock or a fan-out.

- An `in-process` event whose consumer writes money, stock, a webhook delivery or another module's state:
  a crash between the write and the emit loses it. Finding unless the doc names why it is acceptable.
- An `outbox` event emitted OUTSIDE a transaction (`enqueueOutboxEvent` without the transaction's
  `session`), or whose emitter never nudges the relay after the commit: the write and the row can disagree.
- An `outbox` event whose consumers only log or mail: not a finding, the doc allows a mail to repeat.

### 3 — consumers dedupe where a duplicate does harm

The relay marks a row published only after every consumer returned, so a crash re-dispatches it
(`src/kernel/outbox.ts`, module header). A consumer where a duplicate does harm must dedupe on
`meta.eventId`: a counter, a charge, a stock move, a webhook fan-out.

For each consumer of an `outbox` event:

- Write down what it does with the event: money, stock, a counter, a row it creates, a mail, a log.
- A harmful effect needs a dedupe: a unique index on the event id, or an "already done" check on
  `meta.eventId`. A check on the payload's own id (an order id) is NOT a dedupe of this delivery
  unless the effect is also keyed by it. Cite the line that dedupes, or the line that should.
- A fan-out handler attempts every target then throws (`Promise.allSettled`); one that stops at the
  first failure starves the rest on every retry.
- A handler that reads `meta.eventId` and never uses it is a finding.

### 4 — the payload matches the contract

The dispatch validates the stored payload against the schema before a handler runs, and a payload is
a tolerant reader (an unknown field is dropped, not refused). So:

- A field the emitter passes that the schema does not list never reaches a handler: a finding.
- A field a consumer reads that the schema does not list (or lists as optional while the consumer
  treats it as required): a finding.
- A schema field no emitter fills: a note.
- Generated types are `src/**/*.generated.ts`; read the fragment, not the generated copy.

### 5 — a dead row reaches an alert

After the last attempt a row is `dead` and stops blocking. Check the whole chain exists on this tier:

- `outbox_events_dead_total` is incremented where the row is parked (`src/kernel/outbox.ts`).
- The metric is declared in `shared/rules/metrics.yaml`.
- A rule in the alert rules under `docker/observability/` (the `OutboxEventsDead` alert, with its test case in
  the rules' test file) fires on it. The rules files come with the `observability` module, so a tier
  without it has none.
- Whether anything subscribes to `outbox.event_dead` to tell a person, and the doc says so.
- `sweep:outbox` is scheduled (cron or the job runner) and covered by the stale-sweep alert.

A tier without the `observability` module has no alert rules: say so in one line, it is `not traced`
for the alert, not a hole in the code.

## Output

Write `tmp/reports/audit-<run>/event-delivery/<SCOPE>.md`:

| event | transport | emitter (file:line) | consumers (file:line) | what a second delivery does | dedupe (file:line) | verdict |

Verdicts: `safe`, `harmful duplicate`, `lost on crash`, `contract mismatch`, `unobserved`, `not traced`.
Then the four chain checks of step 5 as a short table. Print the non-`safe` rows, harm first.

Rules:

- A name, a comment or a doc is a claim. The dedupe is the line that stops the second effect; open it.
- Never report `harmful duplicate` without saying what the second delivery would write.
- `tmp/reports/` is gitignored. These files are working evidence, not deliverables.
