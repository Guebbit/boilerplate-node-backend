---
type: concept
audience: [developer, architect]
---

# Idempotency

A retried write does the work once: how a repeated POST is recognised and answered from the first result.

## The problem it solves

HTTP clients retry. A mobile app POSTs `/notes`, the server commits, and the connection drops
before the response arrives. The client retries — correctly, by its own lights. Two notes, one
each. The same happens with a load balancer's retry policy, a `fetch` wrapper with
backoff, or a user double-tapping a submit button. This is the default behaviour of every
network, not an edge case.

The repo already has plenty of DOMAIN idempotency — a unique email, a webhook delivery keyed on its
own `webhook-id` — but none of it helps a client retrying a request
the server has never seen before, because the client's own "this is the same attempt" fact is
one only the client holds. `Idempotency-Key` is how it hands that fact to the server.

## How it works

```mermaid
sequenceDiagram
    participant Client
    participant Middleware as idempotencyKey
    participant Mongo
    participant Handler as Route handler

    Client->>Middleware: POST + Idempotency-Key: abc
    Middleware->>Mongo: insert {key, caller, fingerprint, state: in_flight}
    alt insert succeeded
        Middleware->>Handler: next()
        Handler-->>Middleware: response
        Middleware->>Mongo: mark done {status, body}
        Middleware-->>Client: response
    else duplicate key, in_flight, under 5 minutes old
        Middleware-->>Client: 409 Conflict
    else duplicate key, in_flight, older (the attempt died)
        alt ordinary key
            Middleware->>Handler: take the key over, next()
        else do-not-retry key
            Middleware-->>Client: 409 IDEMPOTENCY_OUTCOME_UNKNOWN, stored, staff told
        end
    else duplicate key, done, fingerprint matches
        Middleware-->>Client: stored response, Idempotent-Replayed: true
    else duplicate key, done, fingerprint differs
        Middleware-->>Client: 422 — key reused with a different request
    end
```

The key is accepted in two forms, and both name the same record: the draft's quoted String
(`Idempotency-Key: "abc"`, §2.1 and RFC 9651 §3.3.3) and the bare token every Stripe-style client
sends (`Idempotency-Key: abc`). The stored key is the inner value. It is 1-200 characters of
`A-Za-z0-9_-`; anything else, an unclosed quote included, answers 422, never "ignored".

The fingerprint is the method, the **concrete** path and the canonicalised body. The path, not
the route template: two actions on different notes share a template and an empty body, and must
not share an answer.

It is stored as a keyed digest, never a bare hash: `POST /signup` bodies carry the plaintext
password. See [Pseudonymised identifiers](./security.md#pseudonymised-identifiers).

`src/infrastructure/http/middlewares/idempotency.ts` is the middleware; the schema lives beside
it in `idempotency-model.ts`. Mounted per route — never globally, the same way
`src/infrastructure/http/middlewares/cache.ts`'s `setCache` is — and a no-op when the caller
sends no header at all: on most routes the feature is a courtesy the client opts into. Where a
repeat would do an irreversible thing twice (a [do-not-retry operation](#do-not-retry-operations)) the
key is required, and no header is a 400.

The lock is one atomic insert against a unique index on `(key, caller)`. Whoever's insert lands
first runs the handler; every other insert collides with `E11000`, and that collision — not a
second lookup — is what decides which of the outcomes above a retry gets. An `in_flight` record
older than five minutes belongs to an attempt taken to be dead; a retry takes it over with a
conditional update, so of two racing retries exactly one wins. An ordinary key then runs the
handler again. A do-not-retry key never does: see below. "Caller" is the
authenticated account id, or the request's address for a public route with no account yet
(signup, the contact form) — scoping by caller is what stops one person from reading another's
cached reply merely by guessing or observing their key.

### Which id to send {#which-id}

Send a random id, such as a UUID, and a new one for every new write. A retry sends the same one again.

The memory belongs to the account, not to the API key: everything that signs in as one person, all their sessions and API keys, is one caller.
Two programs of one person that both send `job-42` collide:

| The second program sends                                                                                                            | It gets                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| the same request (method, path and body), once the first has answered                                                               | the first program's answer, `Idempotent-Replayed: true`; **its own write does not run**          |
| a different request, once the first has answered                                                                                    | 422 `IDEMPOTENCY_KEY_MISMATCH`, nothing written                                                  |
| anything while the first is running, or a different request if the first never finished (until the record is taken over or expires) | 409 `IDEMPOTENCY_IN_FLIGHT`, nothing written                                                     |
| the same request, if the first still has no answer after five minutes                                                               | an ordinary write runs; a do-not-retry write does not and gets 409 `IDEMPOTENCY_OUTCOME_UNKNOWN` |

So two programs that each create the same record under one counter-made id end up with one record, not two. A random id does not collide. Stripe
and Adyen scope by account and advise random ids too; the IETF draft leaves the scope to the server. What the account scope buys: a retry that
switches to another API key of the same person still replays, instead of running the write twice.

## Why Mongo, not Redis

`compose.override.yaml` runs the cache with `--maxmemory-policy allkeys-lru`: under memory
pressure Redis evicts **any** key, including one written seconds ago with hours left on its TTL.
An evicted idempotency record does not fail loudly — it silently becomes a duplicate write, at
exactly the moment the system is under load and least able to notice. An idempotency ledger is a
source of truth, so — like every other durable, TTL-bound collection in this repo
(`auditlogs`, `webhookdeliveries`) — it lives in Mongo.

## Where it is mounted

| Route                  | Why                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `POST /account/signup` | Sybil accounts aside, a retried signup must not create two.                                      |
| `POST /notes`          | The template's idempotent create: a retried create replays the first answer, not a second draft. |

## Do-not-retry operations

A do-not-retry operation is a write that creates a new real thing every time it runs, with no state
machine to refuse its repeat. If a retry runs one a second time, the books no longer add up. Core
ships the mechanism and no operation that carries the mark; a module that adds one declares it on
the route itself.

It is mounted with `requireIdempotencyKey({ operation, subjectParam })`, which changes three
things against an ordinary keyed route:

- **The key is required.** No header is a 400 `IDEMPOTENCY_KEY_REQUIRED`. The contract parameter is
  `RequiredIdempotencyKeyHeader`; the IETF draft makes a missing key on a non-idempotent write a
  client error. A request-contract case walks every operation the spec marks with it and sends none.
- **A takeover never runs the handler.** Past the five-minute lease the first attempt may have
  committed (a crash after the commit, a process killed before the done-mark was written). The retry
  that wins the takeover answers a stored `409 IDEMPOTENCY_OUTCOME_UNKNOWN`: every later retry
  replays it, and nothing runs again. The client re-reads the subject and, only if a human decides
  to, sends the operation again with a NEW key. If the record vanishes twice under TTL reclaim, a
  do-not-retry key answers `409 IDEMPOTENCY_IN_FLIGHT` instead of running uncaptured.
- **Staff are told once.** The ledger calls a registered sink (`registerOutcomeUnknownSink`, the way
  `registerAuditSink` works: `infrastructure` cannot import the module that writes the notice). A
  module that adds a do-not-retry operation installs it; core installs none, so nobody is told until
  one does. One notice per stuck ledger record (`dedupeKey` = caller + key), however often it is
  retried. A failed done-mark on such a key is logged at `error`, not `warn`.

A 5xx on these routes never carries `Retry-After`: the 503 of a killed query (`QUERY_TIMEOUT`) can
fire after the commit, and "retry later" would be wrong. A live first attempt that is only slow
still writes its real answer over the stored "unknown" when it finishes: that is the better answer,
and no fencing token is kept for these keys.

```mermaid
flowchart TD
    A[retry with the same key] --> B{record}
    B -- done --> C[replay the stored answer]
    B -- in flight, under 5 min --> D[409 IDEMPOTENCY_IN_FLIGHT]
    B -- in flight, past the lease --> E{do-not-retry?}
    E -- no --> F[run the handler again]
    E -- yes --> G[409 IDEMPOTENCY_OUTCOME_UNKNOWN, stored]
    G --> H[staff told once: bell and mail]
```

The done-mark is written after the answer has gone out, so a process stopped right then would strand
the key in flight, and a client's retry would read a false "unknown". `settleIdempotencyMarks` waits
for pending marks in `shutdownInfra` (beside the PDF renders) for that reason; the MongoDB driver
cuts in-use connections on `close()`, so without it a deploy loses a mark now and then.

## Named exceptions

Every POST or PATCH whose repeat would write again accepts an optional key
([write methods](write-methods.md#retrying-a-post)). The ones that take none are listed
here, each with the reason a repeat is safe, because the IETF draft asks that an exception be
published:

| Class                                | Why a retry is safe                                   | Examples                                                                                                                                                                                         |
| ------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| a state-guarded transition           | the repeat is refused with a 409 by the state machine | `POST /notes/{id}/publish`, `POST /users/{id}/deactivate`                                                                                                                                        |
| a secondary key                      | the domain refuses a duplicate (Zalando 231)          | `POST /users` (unique email)                                                                                                                                                                     |
| an answer carrying a one-time secret | the ledger would store the secret and replay it       | `POST /api-keys`, `POST /webhooks/subscriptions`, 2FA setup and backup codes, `POST /account/refresh` (its answer is a fresh token; a retry past the rotation grace is read as theft, by design) |
| the receiver's own key               | the partner de-duplicates on the same `webhook-id`    | webhook replay: the same delivery row and the same `webhook-id`; a replay already in flight answers 409                                                                                          |
| a repeat that is harmless            | running it twice leaves the same state                | password reset, email change, `DELETE /account`; a cooldown send (a mail resend) answers its second call 429                                                                                     |

## What a failure stores

Every finished attempt is stored, a server fault (5xx) included, and replayed for the
[retention](#retention) window with `Idempotent-Replayed: true`. So a retry under the same key
re-sends the failure without running the handler again; only a new key runs it.

The replay carries the stored status, body, `Content-Type` and the `Location`,
`WWW-Authenticate`, `Allow`, `ETag` and `Content-Location` headers the original answer had.
`Retry-After` is not replayed: a stored 503 must not say "retry later" for the whole retention
window, under a key that can never succeed.

The one answer the ledger stores that no handler wrote is `IDEMPOTENCY_OUTCOME_UNKNOWN`: it
spends the key like any other stored answer.

The ledger never sees a 429. Every budget refuses before the key is claimed (a limiter is mounted
before `idempotencyKey` on every keyed route, walked by
`tests/cross-cutting/limiters-before-the-idempotency-key.test.ts`), so a retry after the wait runs
for real. Stripe's rule: errors before execution begins, rate limiting among them, don't cache a
result ([verified](https://docs.stripe.com/error-low-level)). A handler must not answer 429 after
a write. The contract follows: `Idempotent-Replayed` is declared on every response of a keyed
operation except a 429.

This is Stripe's v1 rule. The alternative, dropping the record on a 5xx so the same key retries
for real, is safe only when every handler is atomic. They are not: a write commits and
then a read fails with a 500, so a rerun writes twice. The client therefore:

- keeps its key only after a lost connection or `409 IDEMPOTENCY_IN_FLIGHT`;
- spends it on any other answer, a 5xx included, and re-reads what the call was about (the
  note) before offering the button again;
- scopes the key to one operation on one subject (a publish of note A never shares a key with a
  publish of note B).

Proven by `tests/integration/idempotency-server-fault.test.ts`.

## A body-less answer is captured too

The ledger records a response through `json`, and a bodiless one (`202` from `acceptedResponse`,
`204` from `noContentResponse`) through `end`. A replay of a bodiless outcome is bodiless too: the
stored status, no content type, no bytes. A keyed route that answers this way replays the same way.

An answer that ends with bytes any other way (`send`, or `write` then `end`) is not recorded: the
key stays in flight and a warning is logged, because a body-less record would replay it truncated.
A keyed route answers through `json` or with no body.

## Retention

`NODE_IDEMPOTENCY_RETENTION_HOURS` (default 24) backs a TTL index on `createdAt`, the same
pattern as every other retained collection — see
[Data retention](../reference/data.md#ttl-windows) for the caveat on changing it after the index
already exists.

## Read next

- [Write Methods: POST](./write-methods-post.md#retrying-a-post): the client side of a retry.
- [Transactional Outbox](./outbox.md)
- [Redis Cache](./redis-cache.md)
