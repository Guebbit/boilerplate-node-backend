---
type: reference
audience: [anyone]
---

# Glossary

The terms each module uses, **defined as that module means them**.

This is deliberately not one flat list. The same word legitimately means different things in two
modules, and that divergence is the whole point of a bounded context — `Soft delete` is one
thing in a module that archives a row and another in a module that destroys it, and a single entry would
have to be wrong in one of those places.

::: tip Where the language actually lives
In the code. `softDelete`, `NoteStatus` — the identifiers **are** the
ubiquitous language, and they are what a change has to move. This page carries the part an
identifier cannot: what the term means, and the constraint behind it.
:::

See [Strategic DDD](../understand/strategic-ddd.md#_3-ubiquitous-language-—-per-context-not-per-app) for why the
language is kept per context rather than shared.

---

## Terms that cross modules

Words used by several modules that mean the same thing in each. One line here; the page that owns the
idea has the rest.

| Term                | What it means here                                                                                                            | Owner                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Tenant**          | Two senses: an organisation (`tenantId`, `tenant` columns), and the industry sense of a SaaS customer. Not the same as a shop | [Tenancy § 7](../understand/tenancy.md#_7-·-the-glossary-of-the-two-tenants)             |
| **Outbox**          | Rows written in the same transaction as the change, drained after commit, so a crash never loses an event                     | [Transactional Outbox](../understand/outbox.md)                                          |
| **Idempotency key** | The `Idempotency-Key` header: a retried write replays the stored answer instead of running twice                              | [Idempotency](../understand/idempotency.md)                                              |
| **Step-up**         | A rule's `stepUp` tier: the action demands a freshly proved session, else `401 REAUTH_REQUIRED`                               | [Asking for the password again](../understand/sessions.md#asking-for-the-password-again) |
| **Permission key**  | `<action>:<Subject>` (`read:Note`), the unit a rule or permission set grants                                                  | [Permission vocabulary](./permission-vocabulary.md)                                      |

---

## `account`

| Term                 | What it means here                                                                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Session**          | Proof of who is asking, one row in `sessions`. In `jwt` mode an access token to spend and a refresh token to renew it; in `cookie` mode one opaque session id, with no refresh token. |
| **Access token**     | Short-lived bearer of identity. Never stored — if it is valid it is trusted.                                                                                                          |
| **Refresh token**    | `jwt` mode only. Long-lived, revocable, its digest kept in the session row. Losing it is what logging out means.                                                                      |
| **Account deletion** | A request that locks the account and promises its erasure at `purgeAt`, then a purge job that destroys the record. Cancelled by a link, a sign-in or staff until then.                |

## `access`

| Term           | What it means here                                                                                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tenant**     | The organisation (or the platform) a role is held in. A membership is always one person, one tenant, one role.                                                                                            |
| **Membership** | The stored ASSIGNMENT of a role to a user in a tenant. A role's own permissions are never stored — they live in `shared/rules/authorization-roles.generated.yaml`, assembled from each module's own file. |
| **Audience**   | `guest`, `unverified` or `customer`: what a request is before any staff role is added, computed from the session and `verifiedAt`, never stored or granted.                                               |

## `antibot`

| Term             | What it means here                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Provider**     | The active human-challenge implementation (`none`, `altcha`, `turnstile`), picked by `NODE_ANTIBOT_PROVIDER` — this module publishes which one, it never runs the gate itself. |
| **Verdict**      | `'ok'` or `'refused'`, what a guarded check (a challenge, an email policy) answers — never a raw boolean, so a caller cannot mistake `undefined` for a pass.                   |
| **Email policy** | How hard to look at a submitted address before trusting it: `off`, `disposable` (deny known throwaway domains) or `mx` (require a resolvable mail exchanger).                  |

## `api-keys`

| Term                    | What it means here                                                                                                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **API key**             | A machine-to-machine credential, `sk_...`, that authenticates a request the way a JWT does — minted, listed and revoked here, the only module that reads or writes the `apikeys` collection. |
| **Mint**                | Issue a new key. Its permissions are always a SUBSET of the creator's own, checked once at creation; the key then holds them fixed and acts as itself — never a caller-chosen superset.      |
| **Credential resolver** | The `kernel/authentication.ts` port this module fills for kind `api_key` (one resolver per kind), so an `sk_...` bearer resolves to a caller the same way a refresh session does.            |

## `audit-logs`

| Term            | What it means here                                                            |
| --------------- | ----------------------------------------------------------------------------- |
| **Audit entry** | One record of an action: the actor, the action, the target, the time.         |
| **Actor**       | Who did it — a user id, or the system when no request was responsible.        |
| **Retention**   | How long an entry survives. Enforced by a TTL index, not by application code. |

## `locales`

| Term           | What it means here                                                                                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Language**   | A tag this deployment offers, from either tier. Registering one in the database never teaches the API to answer in it — only a deployed file does that.                                            |
| **Entry**      | One translated string: a language, a dotted key and its text. Stored one row per pair, so a key is editable on its own.                                                                            |
| **Dictionary** | The nested tree a client consumes, built from entries on read. Never stored in that shape — the rows are flat because flat is what is editable.                                                    |
| **Apps**       | The keyspaces a deployment holds words for — the `backend` app answers API requests, a frontend app offers a downloadable dictionary. The two are independent facts and the manifest reports both. |

## `notes`

| Term       | What it means here                                                                                                            |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Note**   | A signed-in user's own text: a title (translatable), a body and a status.                                                     |
| **Status** | `draft`, `published` or `archived`, moved by the `publish`, `archive` and `unarchive` doors. Only a published note is public. |

## `observability`

| Term         | What it means here                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Health**   | Whether the process can serve. A liveness answer, not a correctness one.                                                                    |
| **Overview** | The numbers a human reads. The counters are assembled from `infrastructure/observability`, owned by nobody; each total is its module's own. |
| **Stream**   | The live SSE feed of those numbers. Cookie-authenticated, because an EventSource cannot set a header.                                       |
| **Scrape**   | The Prometheus endpoint. Static credential, because the caller is a machine with no session.                                                |

## `personal-tokens`

| Term               | What it means here                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Personal token** | A `pat_...` credential a person makes in their own account for their own script. It acts as that person, holding its rules intersected with what they hold at each call. |
| **Owner cap**      | The one place (`callerInScope`) where a token's rules are cut down to its owner's current ones, so a demoted owner shrinks the token on the next call.                   |

## `site`

| Term         | What it means here                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Operator** | Who legally runs the site, read from the `NODE_LEGAL_*` variables and published on `GET /config` once the five required ones are set. |

## `users`

| Term            | What it means here                                                                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **User**        | The person record. Owns identity and the `role` name; owns no credentials workflow — see `account`.                                                          |
| **Role**        | A named permission set on the User (`shared/rules/authorization-roles.generated.yaml`), not a boolean — see [authorization](../understand/authorization.md). |
| **Token**       | A single-use secret bound to a user and a purpose (a `verificationtokens` row, its kind from a closed list).                                                 |
| **Soft delete** | A destroyed account, kept for the audit trail.                                                                                                               |

## `webhooks`

| Term             | What it means here                                                                                                                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Subscription** | One endpoint, owned by whoever configured it, listening for a set of event types. The unit an auto-disable acts on.                                                                                                                                          |
| **Delivery**     | One attempt to POST one event to one subscription. Tracked through `pending` → `in_flight` → `succeeded`/`exhausted`.                                                                                                                                        |
| **Lease**        | A visibility timeout on an `in_flight` delivery (`leaseExpiresAt` + a claim token) — only the holder may write the outcome, and an expired lease is picked up again, so a crash mid-delivery cannot strand a row forever.                                    |
| **Ladder**       | The five-step retry schedule (5s, 5m, 30m, 2h, 10h) a failing subscription climbs — about a subscriber being down, distinct from the broker's own short-lived job retries.                                                                                   |
| **Auto-disable** | What happens after `WEBHOOK_MAX_CONSECUTIVE_FAILURES` (5) exhausted chains in a row over at least three days (`WEBHOOK_MIN_FAILING_MS`): the subscription turns off, an audit row is written and `webhook.subscription_auto_disabled` is announced. No mail. |
| **Envelope**     | The Standard Webhooks body shape, `{ type, timestamp, data }` — `type` is what lets a receiver subscribed to two event types on the same signal tell them apart.                                                                                             |
