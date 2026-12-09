---
type: concept
audience: [developer]
---

# account

Who is making this request: signup, login, sessions, two-factor, OAuth and the account lifecycle.

::: tip At a glance
**Owns** — every way into an account: signup, login, [OAuth](./account-oauth.md), [two-factor auth](./account-two-factor.md), refresh, re-auth, password reset, session listing and revocation, logout-everywhere, [scheduled deletion](#scheduled-deletion), and the [data export](#data-export). Four collections of its own: `sessions`, `verificationtokens`, `accountexports` and `erasureledgers` (the [erasure ledger](../understand/data-retention.md#backups-and-erasure): who was erased and when, so a backup restore can erase them again). It also owns the private [export store](#data-export) and the breached-password check on every password-set path.
**Depends on** — [`users`](./users.md), whose record it authenticates. The repo's only `shared-kernel` edge.
**Breaks if you change** — the token lifetimes or the cookie flags. Every guard in the app resolves through this module.
:::

## Its neighbourhood

<!-- module-graph:account:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    account["account<br/><i>this module</i>"]
    access["access"]
    api_keys["api-keys"]
    users["users"]

    api_keys --> account
    account --> access
    account --> users
    users -. "user.deactivated" .-> account
    users -. "user.deletion_canceled" .-> account
    users -. "user.setup_requested" .-> account
    account -. "account.authenticator_removed" .-> api_keys
    account -. "account.sessions_revoked" .-> api_keys

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class access,api_keys,users generic;
    class account centre;
```

<!-- module-graph:account:end -->

Account mail goes out inline: the reset, verification and deletion links answer a request the user is waiting on, so the request sends them itself instead of waiting for an outbox listener (see [the outbox](../understand/outbox.md#using-it)).

## The story

This module answers the kernel's one question: **who is making this request?** It registers an
auth resolver from its own `onRegistered` hook — run once every enabled module is known, not
merely on import — because installing a function touches no connection, and every guard in the
application depends on it existing before the first request arrives. Registering there rather than
at import time means importing this file for a type or a test does not install the resolver.

It owns four collections. `sessions` holds who is signed in and `verificationtokens` the
one-time links and challenges in flight ([Sessions](./account-sessions.md#where-sessions-live));
`accountexports` is a row per account that asked for its data ([below](#data-export)); `erasureledgers` records who was erased and when ([erasure ledger](../understand/data-retention.md#backups-and-erasure)). The User
record belongs to [`users`](./users.md) and is reached through that module's barrel; the address
book lives in its own module, `addresses` — see that page for why.

An account nobody has used in a long time — no login, no API-key use — is a live account with
less and less live purpose. `npm run job reap:inactive-accounts` (`docker/crontab`, nightly) handles it
in two independent steps:

- **Minimise**, on by default (`NODE_INACTIVE_MINIMISE_DAYS`, 1095): runs the `personalData.minimise`
  hooks — a module holding personal data of its own registers one. The login stays. Stamped `inactivityMinimisedAt`; an account that comes back and goes
  quiet again is minimised again.
- **Delete**, disabled by default (`NODE_INACTIVE_ACCOUNT_DAYS=0`): warns, then soft-, then
  hard-deletes, the hard delete running the same `personalData.erase` hooks every module declares.

Why minimise and not delete: [Data Retention](../understand/data-retention-accounts.md#inactive-accounts-minimise-don-t-delete).
See [Scheduled jobs](../reference/ops.md#scheduled-jobs) for the full mechanism.

::: tip The barrel is one line wide, and that is the story
`session/`, `two-factor/` and `oauth/` are three folders and not one exported symbol between them.
They might look like something authorization would need. It does not: `kernel/authentication.ts`
is the port every request goes through, and this module fills it using its own relative imports. No
sibling has ever reached for a token, a factor or a provider — and no staff route in
[`users`](./users.md) touches a credential at all. Proving who somebody is _is_ what `account` is,
and none of it is anyone else's business.
:::

## The pipeline

**Three ways in, one place they converge.** Password, password-plus-a-factor, and a provider's
redirect all end in the same `issueSession` — two tokens with two lifetimes, and then the one
question the kernel asks on every guarded request. [Sessions](./account-sessions.md) has the
mechanics.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 50}}}%%
flowchart LR
    S["signup"] --> V["verification email"]
    L["login<br/><i>email + password</i>"] --> Q{"2FA armed?"}
    Q -->|no| IS
    Q -->|yes| CH["challenge + code<br/><i>amr gains 'otp'</i>"]
    CH --> IS
    OA["OAuth callback<br/><i>amr is the provider</i>"] --> OQ{"2FA armed?"}
    OQ -->|no| IS
    OQ -->|yes| CH
    IS["issueSession"] --> T["access token<br/><i>short · in memory</i>"]
    IS --> RC["refresh cookie<br/><i>long · httpOnly</i>"]
    RC -->|refresh| T
    T --> G["every guarded request<br/><i>the kernel asks, this module answers</i>"]
    LO["logout everywhere"] -.->|revokes| RC
    US["users"] -. "user.setup_requested" .-> SU["setup link sent"]

    classDef entry fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef token fill:#ede9fe,stroke:#7c3aed,color:#111827;
    classDef done fill:#ccfbf1,stroke:#0f766e,color:#111827;
    class S,L,LO,US,OA entry;
    class T,RC,IS token;
    class V,G,SU,CH done;
```

**A signup writes the account and nothing else.** It grants no role: a self-service account has no
`verifiedAt`, so it is an `unverified` audience, and an OAuth signup sets `verifiedAt` (the provider
vouches for the address), so it is a `customer` from its first request. Verifying an address later
is one field written on the account, with no role to promote. An admin create is the one signup that
may also grant a staff role, see [`users`](./users.md#creating-with-a-role).

**The first password of a staff-created account is its holder's first screen, so it carries the
Terms.** The setup mail links the Terms and the privacy notice (the person's first contact from us,
GDPR Art. 14(3)(b)) and opens `account-setup`, the reset page in setup mode. `POST
/account/password/reset/confirm` takes an optional `termsAccepted: true`. An account with no Terms
record needs it: without it the answer is a 422 naming `termsAccepted`, only after the link is
found and before it is spent, so the same link still works. With it, the password write also
stamps `termsAcceptedAt` and `termsVersion`. The same rule covers "forgot password" on an account
that never accepted. An account that already has a record ignores the field.

::: tip Both entries owe the second factor
The OAuth callback checks `twoFactorEnabledAt` like the password login does and issues the same
challenge — see [OAuth](./account-oauth.md#two-consequences-worth-naming).
:::

### A deleted account and a bad token answer the same

The auth resolver gives a token whose user no longer exists `undefined`, not a rejection, so a deleted account gets the same 401 as a bad token and the answer never tells a caller whether an account exists. See [401 or 403](../understand/security-decisions.md#_401-or-403-and-why-the-guards-agree).

## Its AsyncAPI contract

`asyncapi.internal.yaml` declares the module's own queue: `worker.account.export`, with `AccountExportJobPayload`, consumed by the module's own worker. It declares no `servers`; the shared `rabbitmqLocal` binds it. With no broker the export runs inline after the `202`. See [AsyncAPI workflow](../build/asyncapi-workflow.md).

One payload field has a closed set of values that is the module's own rule table, the revocation reasons. The code derives its type from that table, and a compile-time check proves it against the generated enum (`REASONS_MATCH_CONTRACT` in `account/domain/revocation.ts`), so the contract and the rules cannot drift apart. See [AsyncAPI workflow](../build/asyncapi-workflow.md).

The Prism contract run for this module sends `POST /account/login` credentials that work, a bogus token for the 401, a duplicate signup for the 409, and repeated requests for the rate limiter. See [Contract fragmentation, other bundles](../build/contract-fragmentation-other-bundles.md).

## Audit and analytics events

`USER_SIGNED_UP` (analytics) and `auth.signup` (audit) describe the same instant, and both should exist: one answers "how many signups this week", the other "who created this account, from which IP". Logins and account deletion are audited as well. Revoking an account's sessions is announced as the domain event `account.sessions_revoked`, which `api-keys` listens to in order to revoke the keys that account minted: as imports that would be a cycle, as an event the dependency arrow points one way only.

## What `PUT /account` stores

Two doors keep `PUT /account` honest: the one field that used to need a held state, the new address, has its own door (`POST /account/email-change`, held as `pendingEmail` until proven), so `PUT /account` stores exactly what it is sent; and `DELETE /account` answers 202 because the removal is scheduled, not done. The permission rule conditions on the session answers (a sign-in, `GET /account`, a refresh) are the one place `null` is an operand rather than a value. See [Write methods](../understand/write-methods.md).

## Proving an address {#proving-an-address}

Two **kinds** of email verification share one mechanism, and the distinction is the whole design.
One proves the address an account **already has** — signup, and the explicit re-send. The other
proves the address a `POST /account/email-change` request has **asked for**. They are stored under different
`verificationtokens.type` values (`verify` and `email-change`), and neither can do the other's work: a signup
token that could swap in a `pendingEmail` would be an account takeover with an extra step.

Full detail: [Proving an address, deletion and data export](./account-proof-and-export.md#proving-an-address).

A staff-created account's first mail, the setup link, links the Terms and the privacy notice: that
mail is the first communication with a person whose data came from someone else (Art. 14(3)(b)).
The privacy notice is information, not something to accept; only the Terms carry a tick.

See [Data protection](../understand/data-protection.md#processing-register-art-30) for the register this belongs to.

## Scheduled deletion {#scheduled-deletion}

An account in its deletion grace carries `deletedBy: owner` and `purgeAt` on its `users` row, and a restore link in `verificationtokens`; both go with the account.

`DELETE /account` (a critically fresh session, and a second-factor proof when one is armed) locks the
account, ends its sessions (revocation cause `deletion-scheduled`), mails a restore link and answers
`202 {requestedAt, purgeAt}`. `purgeAt` is `min(requestedAt + NODE_ACCOUNT_DELETION_GRACE_DAYS,
one calendar month later)`: the reasoning, the GDPR clock and the table of what a locked account
loses are in [the retention page](../understand/data-retention-accounts.md#self-deletion-a-grace-under-one-month).

Full detail: [Proving an address, deletion and data export](./account-proof-and-export.md#scheduled-deletion).

## Data export {#data-export}

"Give me my data" (GDPR Art. 15 and 20) is a job, not a request. Building the answer reads every
module's section of the account, and doing that inside the HTTP request held all of them in one
object, per call, for as long as the slowest took. So asking only records a row and queues a
build; a **link** is mailed when the file is ready, never the data. Google Takeout, GitHub and
Facebook all do the same.

The built file lives in this module's own store (`services/export-store.ts`, `NODE_ACCOUNT_EXPORT_STORE_PATH`), not in infrastructure: nothing else reads it.

Full detail: [Proving an address, deletion and data export](./account-proof-and-export.md#data-export).

The export is a background job that mails a link ([account: data export](../modules/account.md#data-export)),
built one section at a time. Each paged collection it walks (api keys)
goes through the shared `readAll(fetchPage, pageSize)` helper until a short page signals done, so
there is no row ceiling and no silently truncated answer. The audit trail reads by cursor instead,
so a long one costs a pass rather than a count and a skip per page.

## Breached passwords {#breached-passwords}

Every path that SETS a password (signup, reset or setup link, change) refuses a breached one; login never
does, since refusing there would only confirm a guess. The check is this module's own
(`services/breached-passwords/`): a committed list, then optionally the Have I Been Pwned range API, both
failing open. The list, the switches and the rungs are described in
[Authentication defences](../understand/defences/authentication.md#guessing-the-credential).

No row for HIBP: only the first 5 hex characters of the password's SHA-1 leave the server, which
identifies no one. No row for the sign-in providers (Google, GitHub): the person picks one to sign
in with, and the provider is their own controller, not ours to sign a DPA with.

The packed rules the frontend evaluates are published as `abilities` on `GET /account`, and on the sign-in and refresh answers; the frontend evaluates _those_, not a copy of the rules. A rule that demands a recent proof (`delete:User` carries `stepUp: critical`) is checked on the way in.

## Abilities {#abilities}

`GET /account` carries the caller's packed rules in both scopes as `abilities`, and the idle
clock as `activity`. A sign-in answer carries the whole `account` view (`AuthTokens.account`), and
a refresh answer carries `abilities`, so a client needs no follow-up read. A client renders from
the server's rules instead of a copy. An API key reads nothing of this: its own record lists the
permissions it was minted with. It also carries `grantableRoles`: the tenant roles the
caller may assign through the user writes. The list comes from `grantableRoles` in the
[`access`](./access.md) service, which asks the same rule as the `403` / `422` those writes answer, so a role
picker built from it offers exactly what the write accepts. Like the rules, it has no authority:
the write is re-checked.

## What other modules add to the answer {#account-view-socket}

The account answer is the one place a client learns about the person it is signed in as, and
some of what it needs is another module's: a module that knows something about the person says so. A module declares `accountView(userId)` on its manifest
(a field `account` itself adds to the kernel's module type, `session/account-view.ts`) and returns only
the members its own `openapi.root.yaml` adds to `AccountView`; the type refuses an account field,
`abilities` and `activity`, so a part can never overwrite one. `account` collects every enabled module's answer in
`onRegistered` (`session/account-view.ts`) and merges it into `GET /account`, the email-change
answer and the three sign-in answers, without importing the module. A build without the module
neither answers nor declares the members. It costs one read per module per answer.

## Terms version {#terms-version}

`NODE_TERMS_VERSION` and `termsVersion()` belong here, with the consent record signup writes: the
version is stored beside the date the Terms were accepted. `GET /config` prints it as `termsVersion`.
A module that freezes a record at creation (an order, in a shop) reads `termsVersion()` to stamp the version in force.

## How its services are laid out

Where `service.ts` outgrows one file it becomes a `services/` folder. `account` took that step, and then a second one: two namespaces behind one `index.ts`, not one
— `accountService` and `twoFactorService`. `export.ts` stays out of both on purpose (see the
barrel's own docblock). A single
object meant every caller of `accountService.login` was, to TypeScript, also coupled to 2FA;
splitting along file boundaries removes that coupling without adding new ones, since
neither group calls the other.

Inside `services/`, one file per flow, as `account` does:

| Files                                                                          | The flow                                                      |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `signup.ts`, `login.ts`, `logout.ts`, `refresh.ts`                             | getting in, getting out, staying in                           |
| `password-reset-request.ts`, `password-reset.ts`, `password.ts`                | asking for a reset link, spending it, changing                |
| `account-deletion.ts`, `purge-deletions.ts`                                    | locking the account, restoring it, and erasing it at the end  |
| `email-change.ts`, `verification.ts`, `profile.ts`                             | the address, its proof, and the other profile fields          |
| `two-factor-enrollment.ts`, `two-factor-challenge.ts`, `two-factor-lockout.ts` | `twoFactorService`: managing factors, the login step, the cap |
| `two-factor-outcomes.ts`                                                       | internal: what the 2FA flows say back                         |

`tokens.ts` is the one worth reading for the reason a
split like this pays off in the first place:
what makes a one-time token live — right type, not expired — is one function there, because a flow
that forgot the expiry comparison would ship a link that worked forever.
`local/no-persistence-imports` is what stops a controller reaching the `verificationtokens`
repository to re-derive it.

The shared [layers quick map](../understand/layers-quick-map.md#when-service-ts-becomes-services) says when a module's `service.ts` becomes a `services/` folder; this is the module that took the step furthest.

## Why it stays one module {#one-module}

Identity is one generic subdomain. Keycloak, Auth0 and better-auth all keep it as one context.

- Split by flow inside the module: one file per flow under `services/*.ts`.
- Keep the `session/`, `oauth/` and `two-factor/` folders.
- No capability modules (a "login" module, a "tokens" module): they would share one collection.
- No external identity provider: the contract is the core of a two-backend boilerplate.

## Alert rules {#alert-rules}

This module's own rules are in its `alerts.yaml`, with their `promtool` cases in `alerts.test.yaml`; `npm run regenerate` joins them into the app rules ([Prometheus](../operate/prometheus.md#alert-rules)). Every threshold is a starting point: tune it to your traffic before trusting it. <!-- doc-paths:ignore -->

| Alert                        | What it means                                                                                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LoginFailureRate`           | failed logins above 1 per second for 5 min                                                                                                                       |
| `LoginFailureShare`          | over half of logins failing for 10 min, with real traffic                                                                                                        |
| `TwoFactorChallengeFailures` | login-time 2FA failures above 0.1 per second for 10 min                                                                                                          |
| `TwoFactorDisableFailures`   | any failed attempt to disable 2FA in 15 min                                                                                                                      |
| `TwoFactorSecretUnreadable`  | an authenticator-app secret the server cannot decrypt (a key lost or swapped) in 15 min: the person's app codes are refused while their other factors still work |
| `OneTimeTokenGuessing`       | more than 20 refused one-time link tokens on one flow in 15 min                                                                                                  |
| `RefreshTokenReuse`          | a refresh token was replayed after rotation                                                                                                                      |
| `AccountExportFailing`       | any personal-data export failed in 15 min (the GDPR deadline is running)                                                                                         |

## Its collections

The module declares collections that expire by TTL index, as `webhooks` does. See [MongoDB and Mongoose](../understand/mongodb-mongoose.md).

## Restoring a backup {#restoring-a-backup}

The shared [Restoring](../operate/backups-restoring.md) page names the erasure step; this module's `erasureledgers` is what it re-applies. The steps below slot in at its step 3 and 4, and the "Erasures after a restore" text follows.

3. **Put the newest erasure ledger back.** The restored copy only knows erasures from before the snapshot.
    - **The live database still answers:** copy its `erasureledgers` collection over the restored one
      (`mongodump --collection erasureledgers`, then `mongorestore --nsInclude="<db>.erasureledgers" --drop`).
    - **The host is gone:** restore the **newest** snapshot's `erasureledgers` the same way
      (`--nsInclude` cannot be combined with `--oplogReplay`, so this is its own `mongorestore` run after the
      full restore of step 2).
4. **Re-apply the erasures, before anything starts:**

5. **Start the stack** and look: log in, fetch an image. Mail, the purge job
   and webhooks only ever see the already-erased state.

#### Erasures after a restore

A backup kept for six months holds accounts erased since. GDPR's accepted standard (the ICO's guidance) lets a
backup keep them until it ages out, **if** they stay "beyond use". The duty to **re-apply every erasure after a
restore, before use** is the EDPB's: its 2025 coordinated enforcement report (p. 20) asks controllers to keep track
of erasure requests and comply with them on restored systems. SDM Baustein 60 (M60.S10) says the same. This repo's
promise is exactly that: [Data retention](../understand/data-retention.md#backups-and-erasure).

```mermaid
flowchart TD
    Silence["0. silence ApiDown, WorkerDown"] --> Stop["1. stop app, worker, worker-heavy, cron, backup"]
    Stop --> Restore["2. restore database and files"]
    Restore --> Ledger["3. put the newest ledger back<br/><i>live DB, or newest snapshot</i>"]
    Ledger --> Reapply["4. ops:reapply-erasures --since<br/><i>accounts, then their held jobs</i>"]
    Reapply -->|failed greater than 0| Reapply
    Reapply --> Queues["4b. empty worker.* queues<br/><i>and the mail .dead queues</i>"]
    Queues --> Logout["4c. delete sessions and tokens,<br/>staff re-revoke from the list"]
    Logout --> Cache["4d. clear the response cache"]
    Cache --> Start["5. start the stack"]
```

The list is the **erasure ledger** (`erasureledgers`): `{ userId, at, kind }`, written inside the erasure's own
transaction (an owner's schedule and cancel too; a staff cancel reaches it a moment later, through the outbox), kept `NODE_ERASURE_LEDGER_RETENTION_DAYS` (220 by default, above the oldest backup with the default
keep knobs; raise it with them). Raise `BACKUP_KEEP_MONTHLY` and the ledger must outlive it, or a restore of the
oldest snapshot brings back an account the ledger has forgotten.

**Deletion locks follow the ledger too.** Besides `erased`, the ledger records `scheduled` (with the
`purgeAt` the owner was promised, stored and never recomputed) and `canceled`. For each account the command
applies the latest event since `--since`: `erased` always wins; otherwise a later `scheduled` locks the account
at the stored date (and ends its sessions), a later `canceled` clears the lock even if `purgeAt` has passed,
and cancel-then-ask-again stays scheduled. The log prints the counts and then the ids of every account in each outcome (`erased`, `alreadyGone`, `rescheduled`, `unscheduled`, `unchanged`, `failed`): the restored audit log lost the rows written after the snapshot, so these ids are the record.
No manual check is needed before starting the stack.

**Only if the ledger is lost** (the host, and the newest snapshot's copy): fall back to the audit events, which
are shorter-lived (`auditlogs` keeps 180 days, `NODE_AUDIT_RETENTION_DAYS`; Loki 7 by default).

- **The database still answers:**

    ```js
    db.auditlogs.find(
        {
            action: {
                $in: ['admin.user.erased', 'system.user.erased', 'auth.account_delete.completed']
            },
            outcome: 'success',
            timestamp: { $gt: ISODate('<the snapshot time>') }
        },
        { action: 1, targetId: 1, actorUserId: 1, timestamp: 1 }
    );
    ```

    The erased user is `targetId` for the admin and system events, `actorUserId` for a self-deletion.

- **The database is gone:** the same events were logged as Winston lines in Loki
  (`{service="api"} |= "user.erased"`), if the logs survived off the host.

Then erase each listed user again (admin `DELETE /users/{id}?hardDelete=true`) **before step 5**. If no source
survives, write it in the incident log, as the
[Art. 33 runbook](../understand/data-protection.md#breach-runbook-art-33-—-72-hours) already asks: the erasures that
could not be re-applied, and why.

## Writes that are not an edit

The revision counter moves wherever `updatedAt` moves, so a write that is not an editor's edit passes `timestamps: false` and touches neither. The account does this for the writes below, so an admin's form is never invalidated by a customer logging in:

- a session token
- a password change
- the reaper's warning on an inactive account

See [Conditional writes](../understand/write-methods-conditional.md).

## A refused signup answers like an accepted one

`POST /account/signup` answers a refused address with the same `201` and the same `Location: /account` as an accepted one, and creates nothing: the antibot refusal must look like a success, or the answer would tell a bot which attempts were caught. It is a deliberate exception to the usual refusal rules in [Write methods](../understand/write-methods.md).

## Where its jobs and its OAuth port live

The `jobs/` row is the interesting one. Leaving a mechanism directory answered _which tier_ owns it —
expiring a refresh token is `account`'s business, not the substrate's. Landing in `services/`
answers _where in the module_, under the
rule [Modules](../understand/modules.md#what-a-module-contains) states: a module root holds the manifest, the
barrel, the contract files, the single-file layers and the self-registering slots, and everything
else goes in a folder named for what it holds. A scheduled job is behaviour, so it sits with the
rest of the module's behaviour.

`account/oauth/providers/` is the one in the tree. It declares what an identity provider must do
(a registry, errors, the state cookie) and selects on the provider's `NODE_OAUTH_<NAME>_CLIENT_ID` pair:
`github.ts` and `google.ts` are both real; the `fake` used in dev and tests is a
[test double](../build/test-doubles.md), outside `src/`. It is not
`infrastructure` for the reason the table above gives: a substrate that knew what an
OAuth handshake was would be holding a business rule.

## Why the module root has a `session/` folder

`account` is the module that forced the layout rule on [Modules](../understand/modules.md#what-a-module-contains) to be written down. Its token surface sits in `session/`, its behaviour in `services/`, and its collection files are plainly `model.ts` and `repository.ts`: a file at the module root is a layer, and a folder is a subject.

## `GET /account` is never cached

`GET /account` once cached a caller's profile for an hour behind a router-wide no-store mount, and was once exposed to the same class of bug as an anonymous answer served back to an admin when `Vary: Authorization` was missing. Both are why a credential-bearing read is uncacheable unless the route says otherwise. See [Redis cache keys](../understand/redis-cache-keys.md#response-headers).

## Its mail and the broker

`account/services/mail.ts` is the caller of `enqueueEmail` for the reset, verification and restore links. The few mails a person is sitting on a screen waiting for go to the urgent queue, `worker.email.urgent`: the verification link, the password-reset link, a two-factor code, the export-ready link and the account-deletion link. Security notices (a password changed, an email-change undo link) stay on the ordinary queue. While the broker is down, a reset token or a two-factor code sits in the database only while undelivered, and an account export is held like any other job, because its pending marker only says "not done", not "queued". See [RabbitMQ](../understand/rabbitmq.md).

## Two endpoints that do not parse a generated schema

`post-signup` is validated by its service against `SignupBody` plus the two rules the contract cannot say (the repeat matches, terms accepted), so a direct caller of the service gets the same 422. `post-login` answers one way for every wrong credential: parsing first would make a too-short password a 422 while a wrong password of the right length is a 401, and it answers before `recordLoginFailure`, so the attempt most worth recording would never reach the audit trail. Both say so in place. See [request flow strategies](../understand/request-flow-strategies.md).

## Hashing passwords

| Attack                   | How it works                                               | This boilerplate                                                                                                                                                                                                                                     |
| ------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Weak password hashing    | MD5/SHA-1, unsalted, fast hashes; rainbow tables           | argon2id from `node:crypto`, salted per hash, applied in a pre-save hook so a plaintext value never reaches storage — `users/model.ts`, `infrastructure/security/password-hash.ts`                                                                   |
| Insufficient work factor | argon2 memory or passes too low, PBKDF2 iterations too few | m = 19 MiB, t = 2, p = 1 (OWASP's second argon2id profile), written once as named constants; a stored hash carries its own parameters, so raising them later never strands an account — `infrastructure/security/password-hash.ts`                   |
| Timing side channel      | a non-constant-time compare, or an early-exit loop         | A login miss compares against a dummy argon2id hash, so an unknown email costs the same as a wrong password — `account/services/login.ts#DUMMY_PASSWORD_HASH`. The metrics credential uses `timingSafeEqual` — `metrics-scraper.ts#isMetricsScraper` |

**Why argon2id, and why from `node:crypto`.** It is OWASP's first choice, and unlike bcrypt it has no
72-byte input limit: bcrypt silently ignored everything after byte 72, so two long passwords sharing
that prefix were the same password. Node 24.7 added `crypto.argon2`, so there is no native addon to
rebuild on every Node major and no package to patch; the boilerplate's `engines.node` is `>=24.15`
for it. Node supplies the primitive; the PHC string and the constant-time compare are the small
part this repository still writes, tested for the cases that matter (a 100-byte password, a foreign
hash, a hash made at another cost).

## Files on disk are plaintext, on purpose

A built data export (`NODE_ACCOUNT_EXPORT_STORE_PATH`) sits unencrypted on the host's disk, like the Mongo data files: at-rest protection is the host's (disk encryption), not this code's. It is kept apart from what that would make worse: private (never under the public directory), regenerable (the frozen rows in Mongo are the record, so they are not backed up), and reaped after a retention window. See [Cryptography, secrets and transport](../understand/defences/crypto-and-secrets.md).

## The tools it uses: jose and argon2id

**What it is.** JSON Web Tokens (JWT) are signed, compact tokens that carry claims (user ID, role, expiry) without a server-side session store. argon2id (from `node:crypto`) is a password hashing algorithm designed to be slow and memory-hungry — which makes brute-force attacks expensive.

## Its mails are the first to need the transport

In production `smtp` is the only transport, and `log` renders then drops every reset, verification and two-factor mail. The email second factor asks the transport whether mail sent through it reaches a person, through `mailDelivers`, instead of naming a transport. A live end-to-end run fires signup and reset mail at invented recipients, which is why the e2e guard exists. See [Email and rendering](../understand/email-and-rendering.md).

## Its session-revocation and email-change rules

`account` (`generic`) keeps its session-revocation and email-change rules in `domain/`, the folder that exists for rules a Transaction Script can also have. See [Subdomains](../understand/strategic-ddd-subdomains.md).

## Erasing its images

Under the `local` driver an account erasure deletes the avatar and its thumbnail, so the container that runs it needs the images folder mounted, the same one `app` writes; without it the orphan sweep and the erasure both walk an empty directory. See [Image processing](../understand/image-processing.md#maintenance).

## Rotating its keys {#rotating-its-keys}

The shared [Key rotation](../operate/key-rotation.md) page has the mechanism and the database credentials; these are this module's keys.

### Signing keys

1. Prepend the new secret to `NODE_TOKEN_ACCESS` and `NODE_TOKEN_REFRESH` (`new-secret,old-secret`), then deploy.
2. Wait out the longest refresh window in play (`NODE_SESSION_TIME_LONG`, 30 days by default), or force
   `logout-all` for every account instead of waiting.
3. Drop the old secret and deploy again. Skipping the wait logs out every session still signed with the entry you remove.

### The TOTP encryption key

Each of the three keys rotates the same way (`NODE_TOTP_ENCRYPTION_KEY` shown). How the ring works: [Encryption-key rings](../understand/security-rotation.md#encryption-key-rings).

1. Prepend the new secret, keep the old one, newest first: `NODE_TOTP_ENCRYPTION_KEY=<new>,<old>`. No
   labels to write: each key's label is derived from the key itself, so two keys can never share
   one. Deploy — every new TOTP enrollment and every delivered-code HMAC now uses `<new>`; every row
   still stamped with `<old>`'s label keeps decrypting against the entry that wrote it.
2. Re-encrypt existing rows onto the new key: `npm run tool -- reencrypt`. In a deployed container, which
   has no npm, run it from `/app` as `node --import tsx scripts/ops/reencrypt.ts` (same flags). Nothing re-encrypts a row lazily:
   only a fresh write of that same field or this script moves it, so skipping it leaves rows
   on the old key that the next step would strand. `npm run tool -- reencrypt --dry-run` writes nothing but DECRYPTS every
   value: it prints, per field, how many sit on each key label (`unknown` when the ring has none of that
   label), then lists the values no ring key opens (field and document id, never the value) and exits 1.
   Run it after every [restore](../operate/backups-restoring.md) too (step 4e). Batched, and safe to repeat: a value already on
   the newest key is not touched, so a second run writes nothing. Each owning module declares its own walk
   on its manifest (`reencrypt` in `module.ts`: user phones, TOTP secrets, webhook secrets); `scripts/ops/reencrypt.ts` runs every
   enabled module's, so it names none. Not scheduled: a rotation is an event, not a cadence.
   Until it finishes, both entries must stay in the ring.
3. Once `npm run tool -- reencrypt --dry-run` reports nothing on the old key's label, drop it from the ring and deploy
   again. A row still stamped with a dropped key's label fails loudly (`Unknown TOTP key version: <label>`)
   rather than reading as garbage. The exception is a user's phone: the account pages leave an
   unreadable one out (logged, counted, `UserPhoneUnreadable`), and a personal-data export of that account fails.

## What a backup holds of it {#in-a-backup}

The shared [Backups](../operate/backups.md) page covers the mechanism. For this module: `app-secrets` holds the encryption keys of every stored 2FA secret, phone and webhook secret, which is why the keys are kept apart from the backups; and `mongodump --oplog` captures a user and the sessions and audit rows about it together or not at all. The count check logs `api.users` and `api.sessions`. Token expiry and TOTP windows assume the host clock is right; the TOTP verifier tolerates small drift by design (`account/two-factor/totp.ts`), and the same `versioned-secret` primitive encrypts its secrets.

## Choosing the session mode at first deploy {#first-deploy}

One early choice in a client's `.env`: `NODE_SESSION_MODE`, how people stay signed in (`jwt`, the default, or `cookie`), which decides whether the two signing secrets are needed at all. Changing it later signs everyone out. See [Choosing the session mode](./account-sessions.md#choosing-the-session-mode).

## What it adds to the shared reference {#reference-notes}

- **Errors:** the 2FA wrong-code lock answers `RATE_LIMITED` on the tenth wrong code of a window. The stop at 100 wrong codes in a row is a `422` `TWO_FACTOR_FACTORS_OFF` with its own sentence, not a 429: waiting does not help, only a backup code does.
- **Responses:** the session list is an unpaged `{ sessions }`, and logout answers `204` with no body.

## Where it departs from the template

The config slice carries its own `check` (the session and OAuth settings) and fills `onRegistered`. Its restore door is `post-account-restore.ts`. See [The module template](../understand/modules-template.md).

## Analytics consent

The consent is the stored `users.analyticsConsent`, once the account has answered (`analyticsConsentAt` records when), read fresh on every request through `AuthContext` and settable through `PUT /account`. A sign-up, a login and a restore are gated on the account's own answer, the one the sign-up form just gave included; the banner header counts only for an account that never answered. An OAuth sign-up after a guest's decline is counted once with the setting off; its first `PATCH` of the no then deletes it under PostHog. See [Analytics](../understand/analytics.md#consent).

## Whose rows a caller is shown {#ownership-sweeps}

Showing a caller only their own rows is not a module contract file's job; the ownership sweeps (`tests/contract/ownership-contract.test.ts`) hold it. They take every id a customer can send and aim another customer's at the route. They hold the other half for lists: every customer read with no id in its path, and every `…/search`, must be in `OWNED_LIST` with a case or in `NOT_A_LIST` with a reason (`tests/support/owned-ids.ts`), and a new one in neither fails by name.

Today the lists are this module's `GET /account/sessions` and `GET /account/oauth/links`, plus `audit-logs`' `GET /account/consultations`. `GET /account`, `/account/reauth`, `/account/2fa` and `/account/export` are in `NOT_A_LIST`: one document, the caller's own, whose id comes from the session. A list case seeds two rows for customer A and one for B through the spec-world seeders, reads as A, and fails if B's marker is in the answer, if A's count moved when B gained a row, or if `meta.totalItems` or the pages of size 1 disagree with it. `DELETE /account/sessions` acts on "all of mine" and has a case of its own: A acts, B's rows must be as they were.

The personal-data export is a list too: `tests/cross-cutting/personal-data-export-isolation.test.ts` seeds A and B in every section with a seeder, downloads A's export and searches it for B. A module adds the seeder for its section to its `tests/spec-world.ts` (`personalData: '<section>'`) or says in that test why it has none.

See [Contract Testing](../build/contract-testing.md).

## Races it has to survive {#races}

Its concurrency suite is `src/modules/account/tests/integration/auth-races.test.ts`: signup, login, session revocation, one-time reset tokens and the limiter proof. Losing is the correct outcome there: nine of ten signups for one address must fail.

**Rate limiting.** `credentialLimiters` is mounted on login, `/password/reset/confirm` and `/restore`. It is a set of four budgets — one per account named, one per address calling, one per address block and one per device — and only failed attempts spend any of them. Signup has its own budgets, `signupLimiters`, and every request counts there, because the abuse it guards against (a Sybil account) is a successful 201. At the shipped budgets a ten-participant signup race sits close to the per-address `signupLimiters` limit and twelve starts returning 429s, so `tests/support/setup-environment.ts` raises them all — raising one alone just moves which of them the suite trips over. The shared assertion rejects a 429 explicitly, since "not two users" is trivially true when two requests never reached the handler.

**Patterns it holds.**

| Shape                                                   | What went wrong                          | Fix                                                                       |
| ------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| Check-then-insert against a non-unique index            | Two accounts on one address              | Unique index, after the error interpreter answers 409 for a duplicate key |
| Read-modify-write of `oauthAccounts` (`push`, `save()`) | Concurrent logins silently lose sessions | Atomic `$push` / `$pull`, evaluated by the database at write time         |

Mongoose records the **change**, not the resulting value. `doc.oauthAccounts.push(entry)` then `save()` sends `$push`, so two writers keep both entries. `doc.oauthAccounts = doc.oauthAccounts.filter(…)` or `= [...doc.oauthAccounts, entry]` sends `$set` of the whole array, so an unlink silently restores a provider link, or a fresh link goes missing. Sessions and one-time tokens are their own rows, one per session, so there is nothing to rebuild.

A closing order matters: adding a unique index **before** the error interpreter knows a duplicate-key error converts a data bug into an availability bug, a 500 on an ordinary signup.

See [Concurrency Testing](../build/concurrency-testing.md).

## Naming its operations {#operation-names}

A login step is `POST /account/login/<step>` with the operationId `login<Step>` and no flag: `/account/login/restore`, `loginRestore`. The two writes that make a named thing keep the domain verb on the noun: `POST /account/2fa/backup-codes` is `regenerateBackupCodes`, and `POST /account/password/reset` is `requestPasswordReset`.

The same page says how the session credential is declared: `[{cookieAuth: []}]` names the `__Host-session` cookie (the refresh token in `jwt` mode, the session id in `cookie` mode), required on the two SSE streams, since `EventSource` cannot set a header.

See [OpenAPI Workflow](../build/openapi-workflow.md).

## What the request-contract walk needs from it

The walk ([Contract request data](../build/contract-request-data.md)) cannot reach a 2xx on `signup`, `changePassword` or `confirmPasswordReset` with generated bodies alone:

- `SignupBody.passwordConfirm` has its own `.min(8)` and no `.refine()` tying it to `password`; the "must match" rule lives in application code. `FIELD_OVERRIDES` relinks `passwordConfirm = payload.password` for those three operations, except in the one case where the confirmation is the field under test.
- A legal body can still meet a wrong password; those operations are named in `NEEDS_STATE_OR_SIGNATURE`.

## What the build pages name of it

- **Export schema.** `AccountExportResponse` lives in `account/openapi.yaml` as a stub (`exportedAt`, `profile`); each contributing module adds its part, and the bundler assembles the response ([Contract fragmentation: state](../build/contract-fragmentation-state.md)).
- **Owned schemas.** The password fields are `account`'s own.
- **Outbound port.** `account/oauth/` is the worked example of a `providers/` folder ([Module lifecycle](../build/module-lifecycle.md)).
- **Development double.** `account/development.ts` registers the OAuth `fake`, which says "signed in"; it is the one development double the build ships ([Test doubles](../build/test-doubles.md)).
- **Removal drill.** `rm -rf src/modules/{access,account,users}` is the set the drill removes, because `account → users`, `account → access` and `users → access` are declared edges ([Module removal](../build/module-removal.md)).

## Its idempotency

`POST /account/signup` takes the `Idempotency-Key`: a retried signup must not create two accounts, and the memory is keyed by the caller's address while there is no account yet. A refresh, 2FA setup and its backup codes answer a one-time secret, so they take no key (a refresh retried past the rotation grace is read as theft, by design). A password reset, an email change and `DELETE /account` are harmless to repeat, and a mail resend answers its second call 429. See [Idempotency: named exceptions](../understand/idempotency.md#named-exceptions).

## What the dependency and comment pages name of it

- **Its manifest.** `account/module.yaml` is the worked example of `dependsOn`: `access` (`rolesOf`, `assignRole`, `assignDefaultRole`) and `users` (the User document, the repo's one shared kernel) ([Dependency graph](../build/dependency-graph.md)).
- **The cycle shape.** `account ↔ users` is the example of a two-module cycle one function creates, and the OAuth provider port is one of the ports that closes an import ([Dependency graph](../build/dependency-graph.md)).
- **Its header docblock** is the worked `@module` example: "Authentication and the account lifecycle", owning the address book, sharing the User document with `users`, reaching far through `POST /account/export` ([Code comments](../build/code-comments.md)).
- **Its race file.** `tests/integration/auth-races.test.ts` (signup, login, session revocation, one-time reset tokens, the limiter proof) and `tests/support/race.ts` are listed in [Concurrency testing](../build/concurrency-testing.md).

## Its rows in the attack tables

The rows of [Client-side](../understand/defences/client-side.md) and [Data layer](../understand/defences/data-layer.md) that only a tier with sign-in has:

| Attack                            | How it works                                                                 | This backend's half                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cross-site request forgery (CSRF) | cookies auto-attached to a cross-site form or fetch; no token, no `SameSite` | **In `jwt` mode no ambient cookie authenticates a mutation.** Every write requires an `Authorization: Bearer` header, which the browser never attaches on its own — only code the frontend runs can. (In `cookie` mode the session cookie does authenticate writes, so every one of them checks the `Origin` instead — see [the two modes](authentication.md).) The refresh cookie the browser DOES send automatically only reaches `POST /account/refresh`, which MINTS a token rather than acting on one, and which (like logout and the SSE streams) refuses a request naming a foreign `Origin`. The frontend's half is attaching the header — `boilerplate-vue-frontend/src/infrastructure/http/interceptors.ts#onRequest`. |
| Login CSRF                        | a forged login form lands the victim in the attacker's session               | The OAuth callback is the case that matters: a double-submit `state` cookie, minted and set in the same response that hands it to the provider, and the callback rejects a mismatch with 400 — `account/oauth/state.ts`, `account/controllers/get-oauth-callback.ts`. The frontend's only role is the top-level navigation that starts the dance.                                                                                                                                                                                                                                                                                                                                                                                |
| Cookie flag omissions             | missing `HttpOnly`, `Secure`, `SameSite`                                     | The refresh cookie (`__Host-session`) is `httpOnly`, `sameSite: 'lax'`, `Secure` everywhere, `Path=/`, no `Domain` (the `__Host-` prefix). The `isAuth` UI hint set alongside it is deliberately none of those — it carries no credential — `account/session/cookies.ts`. See [Taking the session](authentication.md#taking-the-session).                                                                                                                                                                                                                                                                                                                                                                                        |
| Open redirect                     | `?next=` not validated; used for phishing and OAuth token theft              | **Closed here.** The redirect URI and post-login URL are both derived from server config, never from the request or the provider's answer — `account/oauth/config.ts#oauthRedirectUri`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Sensitive data in client storage  | tokens in `localStorage`, PII in IndexedDB                                   | Shared. This API's part is keeping the REFRESH token in an `httpOnly` cookie the frontend cannot read at all — `account/session/cookies.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

| Attack              | How it works                            | This backend's half                                                                                                                                                                                                             |
| ------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secrets in database | third-party tokens in plaintext columns | Session, reset and restore tokens are stored as sha256 digests; backup codes as salted `scrypt`; a TOTP device secret is AES-256-GCM under a versioned key — `src/infrastructure/security/hash-token.ts`, `account/two-factor/` |

## Its API-standard exceptions

Rows of the exceptions table in [API standards](../understand/api-standards.md), with the columns the table has: id, the rule, what the endpoint does, why, source.

| `oauth-callback-get` | RFC 9110 §9.2.1: a GET is safe, it changes nothing | `GET /account/oauth/{provider}/callback` sets a session | the identity provider redirects the browser, and a redirect is a GET; the method is not ours to choose. The `state` cookie is the CSRF guard: [OAuth](../modules/account-oauth.md#the-endpoint-surface-and-how-failure-travels) | from memory (RFC 6749 §3.1.2) |
| `signup-refusal-201` | RFC 9110 §15.3.2: a 201 means created | when antibot rung 2 (`NODE_ANTIBOT_EMAIL_POLICY`) refuses an address, `POST /account/signup` still answers 201 with the account body and `Location: /account`; nothing is stored and no session cookie is set | a bot must not learn its address was refused. Only the missing `Set-Cookie` tells the two apart; rung 2 is off by default: [Deliberate exceptions](write-methods.md#deliberate-exceptions) | verified: https://www.rfc-editor.org/rfc/rfc9110#section-15.3.2 |
| `collection-delete` | AIP-135: a Delete names one resource. Deleting many is a custom POST: `:batchDelete` with the names (AIP-235, "POST (not DELETE)"), or `:purge` with a filter and a `force` dry run (AIP-165) | `DELETE` on the collection empties the caller's own rows: `DELETE /cart/items` (200, the empty cart), `DELETE /notifications` (204, `audience` narrows it), `DELETE /account/sessions` (204, every session ends) | RFC 9110 §9.3.5 lets a DELETE target any resource, a collection included, and RFC ranks above AIP. The caller removes all of its own rows, not a named set or a filter over thousands, so neither batch nor purge fits. GitHub's remove-all-labels is the same shape. Shopify (`POST /cart/clear.js`) and Solidus (`PUT …/empty`) use an action instead: [DELETE — remove](write-methods.md#delete-—-remove) | verified 2026-11-08: https://google.aip.dev/135, https://google.aip.dev/165, https://google.aip.dev/235, GitHub labels API, Shopify ajax cart; Solidus from memory |

`GET /account` changes `lastActiveAt` on every read, so its ETag changes on every read: `no-store`, forced read, and nobody polls it.

## What the testing pages cite of it

- `services/login.ts` is the worked example of blast-radius ordering (a login service at 53% mattered more than a lower-scoring model) and of a fast mutant run ([Mutation testing ratchet](../build/mutation-testing-ratchet.md), [Running mutation tests](../build/mutation-testing-running.md)).
- Its mandatory signup-consent checkbox is the example of a rule spanning both repos with one home ([AI auditing](../build/ai-auditing.md)).
- `tests/integration/` holds the dynamic `await import(...)` that the `isolatedModules` note protects ([Unit testing](../build/unit-testing.md)).

## Read next

- [Proving an address, deletion and data export](./account-proof-and-export.md) — a deeper page of this module
- [Sessions](./account-sessions.md) — the token mechanics, in detail
- [Two-factor authentication](./account-two-factor.md) — the registry, and the enrollment state machine
- [OAuth](./account-oauth.md) — the provider port and the three outcomes of a callback
- `addresses` — shares the `/account` URL prefix and the frontend screen
- [`users`](./users.md) — the collection this module shares
- [Security](../understand/security.md) — hashing, cookies, the headers around them, and this module's own rate-limit budgets
- [Request Flow](../understand/request-flow.md) — where the guard sits in a request
- [Strategic DDD](../understand/strategic-ddd.md#_2-context-map-—-how-a-module-reaches-its-siblings) — what `shared-kernel` costs
