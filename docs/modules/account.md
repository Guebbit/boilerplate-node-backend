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
    personal_tokens["personal-tokens"]
    users["users"]

    api_keys --> account
    personal_tokens --> account
    account --> access
    account --> users
    users -. "user.deactivated" .-> account
    users -. "user.deletion_canceled" .-> account
    users -. "user.setup_requested" .-> account
    account -. "account.sessions_revoked" .-> api_keys
    account -. "account.sessions_revoked" .-> personal_tokens

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class access,api_keys,personal_tokens,users generic;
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

An account nobody has signed in to in a long time is a live account with
less and less live purpose. `npm run job reap:inactive-accounts` (`docker/crontab`, nightly) handles it
in two independent steps:

- **Minimise**, on by default (`NODE_INACTIVE_MINIMISE_DAYS`, 1095): runs the `personalData.minimise`
  hooks — a module holding personal data of its own registers one. The login stays. Stamped `inactivityMinimisedAt`; an account that comes back and goes
  quiet again is minimised again.
- **Delete**, disabled by default (`NODE_INACTIVE_ACCOUNT_DAYS=0`): warns, then soft-, then
  hard-deletes, the hard delete running the same `personalData.erase` hooks every module declares.

Why minimise and not delete: [Data Retention](../understand/data-retention-accounts.md#inactive-accounts-minimise-don-t-delete).
See [Scheduled jobs](../reference/ops.md#scheduled-jobs) for the full mechanism.

An account whose address **nobody confirmed** ends by itself, and this is on by default.
`npm run job reap:unverified-accounts` (hourly) mails a reminder with a new link on each day of
`NODE_UNVERIFIED_REMINDER_DAYS` (3,6), locks the account on day `NODE_UNVERIFIED_DELETE_DAYS` (7) and
erases it `NODE_UNVERIFIED_ERASE_DAYS` (30) later, through the same `personalData.erase` hooks. Who is
skipped, what opens it again and what `0` does:
[Never confirmed](../understand/data-retention-accounts.md#never-confirmed-locked-then-erased).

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
is one field written on the account, with no role to promote. A sign-up also starts the clock of an
address nobody confirms, and its verification mail names both dates. An admin create is the one signup that
may also grant a staff role, see [`users`](./users.md#creating-with-a-role).

**The first password of a staff-created account is its holder's first screen, so it carries the
Terms.** The setup mail links the Terms and the privacy notice (the person's first contact from us,
GDPR Art. 14(3)(b)) and opens `account-setup`, the reset page in setup mode. `POST
/account/password/reset/confirm` takes an optional `termsAccepted: true`. An account with no Terms
record needs it: without it the answer is a 422 naming `termsAccepted`, only after the link is
found and before it is spent, so the same link still works. With it, the password write also
stamps `termsAcceptedAt` and `termsVersion`. The same rule covers "forgot password" on an account
that never accepted. An account that already has a record ignores the field.

**That link lives 7 days** (`ACCOUNT_SETUP_TTL_MS`), and the mail says so: nobody is waiting for an
invitation when it arrives. The reset link, the one mailed after an email undo included, keeps
`NODE_PASSWORD_RESET_TTL_MS` (an hour). Both are one token type, so only the newest works: a "forgot
password" request replaces a setup link with a one-hour reset link. A dead one answers "This link no
longer works.", and the page offers "Forgot password?" under it.

::: tip Both entries owe the second factor
The OAuth callback checks `twoFactorEnabledAt` like the password login does and issues the same
challenge — see [OAuth](./account-oauth.md#two-consequences-worth-naming).
:::

### A deleted account and a bad token answer the same

The auth resolver gives a token whose user no longer exists `undefined`, not a rejection, so a deleted account gets the same 401 as a bad token and the answer never tells a caller whether an account exists. See [401 or 403](../understand/security-decisions.md#_401-or-403-and-why-the-guards-agree).

## Its AsyncAPI contract

`asyncapi.internal.yaml` declares the module's own queue: `worker.account.export`, with `AccountExportJobPayload`, consumed by the module's own worker. It declares no `servers`; the shared `rabbitmqLocal` binds it. With no broker the export runs inline after the `202`. See [AsyncAPI workflow](../build/asyncapi-workflow.md).

One payload field has a closed set of values that is the module's own rule table, the revocation reasons. The code derives its type from that table, and a compile-time check proves it against the generated enum (`REASONS_MATCH_CONTRACT` in `account/domain/revocation.ts`), so the contract and the rules cannot drift apart. See [AsyncAPI workflow](../build/asyncapi-workflow.md).

## Its client-collection probes

The client-collection bundler's probes for this module send `POST /account/login` credentials that work, a bogus token for the 401, a duplicate signup for the 409, and repeated requests for the rate limiter. See [Contract fragmentation, other bundles](../build/contract-fragmentation-other-bundles.md).

## Audit and analytics events

`USER_SIGNED_UP` (analytics) and `auth.signup` (audit) describe the same instant, and both should exist: one answers "how many signups this week", the other "who created this account, from which IP". Logins and account deletion are audited as well. Ending an account's sessions wholesale is announced as the domain event `account.sessions_revoked`, which carries `endedAt`, the session epoch the move stored. `api-keys` and `personal-tokens` listen to it and revoke what the account made under an earlier epoch, so a redelivery never reaches a credential a new login made after: as imports that would be a cycle, as an event the dependency arrow points one way only. A password change announces it too, with the reason `password-change`: `personal-tokens` revokes its tokens, `api-keys` ignores that reason, since a key acts as itself.

### Controllers that emit their own audit row

An audit row is recorded from the service, beside the write. Three account handlers argue in place why they emit themselves:

- `post-login` keeps the failure and success emits at the handler, because the success row may only fire once the refresh token, the cookies and the access token all exist, a step later than `login()` proving the credentials matched.
- `post-reset-request` emits **unconditionally**, whether or not the address belongs to an account. An emit reachable only after a user is found would make the audit trail leak the existence the identical response hides: the same user-enumeration guarantee, one layer down.
- `get-oauth-callback` emits only on a genuine login, which is known once the callback has finished.

## What `PUT /account` stores

Two doors keep `PUT /account` honest: the one field that used to need a held state, the new address, has its own door (`POST /account/email-change`, held as `pendingEmail` until proven), so `PUT /account` stores exactly what it is sent; and `DELETE /account` answers 202 because the removal is scheduled, not done. The permission rule conditions on the session answers (a sign-in, `GET /account`, a refresh) are the one place `null` is an operand rather than a value. See [Write methods](../understand/write-methods.md).

## Proving an address {#proving-an-address}

Two **kinds** of email verification share one mechanism, and the distinction is the whole design.
One proves the address an account **already has** — signup, and the explicit re-send. The other
proves the address a `POST /account/email-change` request has **asked for**. They are stored under different
`verificationtokens.type` values (`verify` and `email-change`), and neither can do the other's work: a signup
token that could swap in a `pendingEmail` would be an account takeover with an extra step.

Full detail: [Proving an address, deletion and data export](./account-proof-and-export.md#proving-an-address).

On an account not yet confirmed, a link of either kind lasts until seven days past its planned
erasure, not the usual 24 hours, so it still opens a locked account. A corrected address moves the lock
to at least a day after the request. A finished "Forgot password" proves the mailbox too and opens it
as well.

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
A request whose session ended while it ran is refused with `401` and locks nothing
([credential writes](./account-sessions-cookie.md#credential-writes)).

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
built one section at a time. Each paged collection it walks (api keys, personal tokens)
goes through the shared `readAll(fetchPage, pageSize)` helper until a short page signals done, so
there is no row ceiling and no silently truncated answer. The audit trail reads by cursor instead,
so a long one costs a pass rather than a count and a skip per page.

## Breached passwords {#breached-passwords}

Every path that SETS a password (signup, reset or setup link, change) refuses a breached one; login never
does, since refusing there would only confirm a guess. The check is this module's own
(`services/breached-passwords/`): a committed list (`rules.breached-passwords.txt`), then optionally the Have I Been Pwned range API, both
failing open. The list is rebuilt by hand with this module's `scripts/refresh-breached-passwords.ts`
(`npm run tool -- refresh:breached-passwords`); the list, the switches and the rungs are described in
[Authentication defences](../understand/defences/authentication.md#guessing-the-credential).

No row for HIBP: only the first 5 hex characters of the password's SHA-1 leave the server, which
identifies no one. No row for the sign-in providers (Google, GitHub): the person picks one to sign
in with, and the provider is their own controller, not ours to sign a DPA with.

The legal points on this page are [engineering notes](../understand/data-protection.md#what-this-page-is-not): a legal expert must
confirm them.

The packed rules the frontend evaluates are published as `abilities` on `GET /account`, and on the sign-in and refresh answers; the frontend evaluates _those_, not a copy of the rules. A rule that demands a recent proof (`delete:User` carries `stepUp: critical`) is checked on the way in.

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists. `read:Account` and `write:Account` are the caller's own account and nothing else (`userId: $caller.id` rides into every query). A [personal token](./personal-tokens.md) may hold them, an API key may not.

Ten routes ask for them, behind `isAuthOrOwnerToken` (a session or a token; a key gets 401): `read:Account` opens `GET /account`, `GET /account/sessions`, `GET /account/sessions/{sessionId}`, `GET /account/export` (the status) and `GET /account/consultations`; `write:Account` opens `PUT` and `PATCH /account`, `DELETE /account/email-change`, `POST /account/email-change/resend` and `POST /account/email-verification/resend`. On `PUT` and `PATCH` the permission runs before the upload, so a token that may not write stores no file. A token sees no `current` session and its `activity` holds `lastActiveAt` only.

<!-- permissions:start -->

| Rule            | Set          | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential       | What it lets them do                                                                      |
| --------------- | ------------ | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------------- | ----------------------------------------------------------------------------------------- |
| `read:Account`  | `AccountOwn` | —       | ✅ own       | ✅ own     | ✅ own    | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | ✅ not `api_key` | Read one's own profile, sessions, export status and the list of who opened one's data.    |
| `write:Account` | `AccountOwn` | —       | ✅ own       | ✅ own     | ✅ own    | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | ✅ not `api_key` | Change one's own profile, cancel or resend an email change, resend the verification mail. |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## Abilities {#abilities}

`GET /account` carries the caller's packed rules in both scopes as `abilities`, and the idle
clock as `activity`. An account whose address nobody confirmed also gets `unverifiedLockAt`, the
earliest moment it
[can be locked](../understand/data-retention-accounts.md#never-confirmed-locked-then-erased); staff
never do. The sign-up answer does not carry it, because a refused address gets the same answer.
A sign-in answer carries the whole `account` view (`AuthTokens.account`), and a refresh answer
carries `abilities`, so a client needs no follow-up read. A client renders from the server's rules
instead of a copy. An API key reads nothing of this: its own record lists the
permissions it was minted with.
A personal token's `abilities` list its own rules, cut down to what its owner holds, never the owner's whole set. It also carries `grantableRoles`: the tenant roles the
caller may assign through the user writes. The list comes from `grantableRoles` in the
[`access`](./access.md) service, which asks the same rule as the `403` / `422` those writes answer, so a role
picker built from it offers exactly what the write accepts. Like the rules, it has no authority:
the write is re-checked.

## What other modules add to the answer {#account-view-socket}

The account answer is the one place a client learns about the person it is signed in as, and
some of what it needs is another module's: a module that knows something about the person says so. A module declares `accountView(userId)` on its manifest
(a field `account` itself adds to the kernel's module type, `session/account-view.ts`) and returns only
the members its own `openapi.root.yaml` adds to `AccountView`; the type refuses an account field,
`abilities`, `activity` and `unverifiedLockAt`, so a part can never overwrite one. `account` collects every enabled module's answer in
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

| Files                                                                          | The flow                                                       |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `signup.ts`, `login.ts`, `logout.ts`, `refresh.ts`                             | getting in, getting out, staying in                            |
| `password-reset-request.ts`, `password-reset.ts`, `password.ts`                | asking for a reset link, spending it, changing                 |
| `account-deletion.ts`, `purge-deletions.ts`                                    | locking the account, restoring it, and erasing it at the end   |
| `email-change.ts`, `email-change-undo.ts`, `verification.ts`, `profile.ts`     | the address, its undo, its proof, and the other profile fields |
| `two-factor-enrollment.ts`, `two-factor-challenge.ts`, `two-factor-lockout.ts` | `twoFactorService`: managing factors, the login step, the cap  |
| `two-factor-outcomes.ts`                                                       | internal: what the 2FA flows say back                          |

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
are shorter-lived (`auditlogs` keeps 180 days, `NODE_AUDIT_RETENTION_DAYS`; Loki keeps the audit lines 180 days too, by default).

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
- the dates, the lock and the unlock of an account that never confirmed its address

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

`account/services/mail.ts` is the caller of `enqueueEmail` for the reset, verification and restore links. The few mails a person is sitting on a screen waiting for go to the urgent queue, `worker.email.urgent`: the verification link, the password-reset link, a two-factor code, the export-ready link, the account-deletion link and the link mailed after an email change was undone ([what the undo takes away](./account-proof-and-export.md#undo-reclaims)), sent to the restored address. Security notices (a password changed, an email-change undo link) stay on the ordinary queue, and so does the reminder to confirm an address (`account.unverified-reminder`), which the hourly job queues for somebody who is not waiting. While the broker is down, a reset token or a two-factor code sits in the database only while undelivered, and an account export is held like any other job, because its pending marker only says "not done", not "queued". See [RabbitMQ](../understand/rabbitmq.md).

## Two endpoints that do not parse a generated schema

`post-signup` is validated by its service against `SignupBody` plus the two rules the contract cannot say (the repeat matches, terms accepted), so a direct caller of the service gets the same 422. `post-login` answers one way for every wrong credential: parsing first would make a too-short password a 422 while a wrong password of the right length is a 401, and it answers before `recordLoginFailure`, so the attempt most worth recording would never reach the audit trail. Both say so in place. See [request flow strategies](../understand/request-flow-strategies.md).

## Hashing passwords

| Attack                   | How it works                                               | This boilerplate                                                                                                                                                                                                                                     |
| ------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Weak password hashing    | MD5/SHA-1, unsalted, fast hashes; rainbow tables           | argon2id from `node:crypto`, salted per hash, applied in a pre-save hook so a plaintext value never reaches storage — `users/model.ts`, `users/password-hash.ts`                                                                                     |
| Insufficient work factor | argon2 memory or passes too low, PBKDF2 iterations too few | m = 19 MiB, t = 2, p = 1 (OWASP's second argon2id profile), written once in `users/rules.yaml`; a stored hash carries its own parameters, so raising them later never strands an account — `users/password-hash.ts`                                  |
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
   the newest key is not touched, so a second run writes nothing. The run logs `rewritten` (values the database changed)
   and `skipped`: a skipped value was changed or deleted during the run and is left as it is; the dry run of step 3
   shows whether any is still on the old key; if so, run this step again. Each owning module declares its own walk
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

- **Errors:** the 2FA wrong-code lock answers `RATE_LIMITED` on the tenth wrong code of a window. The stop at 100 wrong codes in a row is a `422` `TWO_FACTOR_FACTORS_OFF` with its own sentence, not a 429: waiting does not help. The app and emailed codes stay off until a backup code works or an email undo leaves no app on.
- **Responses:** the session list is an unpaged `{ sessions }`, and logout answers `204` with no body.

## Where it departs from the template

The config slice carries its own `check` (the session and OAuth settings) and fills `onRegistered`. Its restore door is `post-account-restore.ts`. See [The module template](../understand/modules-template.md).

## Analytics consent

The consent is the stored `users.analyticsConsent`, once the account has answered (`analyticsConsentAt` records when), read fresh on every request through `AuthContext` and settable through `PUT /account`. A sign-up, a login and a restore are gated on the account's own answer, the one the sign-up form just gave included; the banner header counts only for an account that never answered. An OAuth sign-up after a guest's decline is counted once with the setting off: that redirect carries no header, and a guest's no is not copied onto the account. Under PostHog, a later first no on the account deletes it. See [Analytics](../understand/analytics.md#consent).

## Whose rows a caller is shown {#ownership-sweeps}

Showing a caller only their own rows is not a module contract file's job; the ownership sweeps (`tests/contract/ownership-contract.test.ts`) hold it. They take every id a customer can send and aim another customer's at the route. They hold the other half for lists: every customer read with no id in its path, and every `…/search`, must be in `OWNED_LIST` with a case or in `NOT_A_LIST` with a reason (`tests/support/owned-ids.ts`), and a new one in neither fails by name.

Today the lists are this module's `GET /account/sessions` and `GET /account/oauth/links`, plus `audit-logs`' `GET /account/consultations`. `GET /account`, `/account/reauth`, `/account/2fa` and `/account/export` are in `NOT_A_LIST`: one document, the caller's own, whose id comes from the session. A list case seeds two rows for customer A and one for B through the spec-world seeders, reads as A, and fails if B's marker is in the answer, if A's count moved when B gained a row, or if `meta.totalItems` or the pages of size 1 disagree with it. `DELETE /account/sessions` acts on "all of mine" and has a case of its own: A acts, B's rows must be as they were.

The personal-data export is a list too: `tests/cross-cutting/personal-data-export-isolation.test.ts` seeds A and B in every section with a seeder, downloads A's export and searches it for B. A module adds the seeder for its section to its `tests/spec-world.ts` (`personalData: '<section>'`) or says in that test why it has none.

See [Contract Testing](../build/contract-testing.md).

## Races it has to survive {#races}

Its concurrency suite is `src/modules/account/tests/integration/auth-races.test.ts`: signup, login, session revocation, one-time reset tokens and the limiter proof. Losing is the correct outcome there: nine of ten signups for one address must fail.

**Rate limiting.** `credentialLimiters` is mounted on login, `/password/reset/confirm` and `/restore`. It is a set of four budgets — one per account named, one per address calling, one per address block and one per device — and only failed attempts spend any of them. Signup has its own budgets, `signupLimiters`, and every request counts there, because the abuse it guards against (a Sybil account) is a successful 201. At the shipped budgets a ten-participant signup race sits close to the per-address `signupLimiters` limit and twelve starts returning 429s, so `tests/support/setup-environment.ts` raises them all — raising one alone just moves which of them the suite trips over. The shared assertion rejects a 429 explicitly, since "not two users" is trivially true when two requests never reached the handler.

**Patterns it holds.**

| Shape                                                   | What went wrong                                                     | Fix                                                                       |
| ------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Check-then-insert against a non-unique index            | Two accounts on one address                                         | Unique index, after the error interpreter answers 409 for a duplicate key |
| Read-modify-write of `oauthAccounts` (`push`, `save()`) | Concurrent link and unlink silently lose or restore a provider link | Atomic `$push` / `$pull`, evaluated by the database at write time         |

One whole-array write is meant: the [email undo](./account-proof-and-export.md#undo-reclaims) sets
`oauthAccounts = []`, read and written in one transaction, so a link landing in between is a write
conflict and the transaction runs again.

Mongoose records the **change**, not the resulting value. `doc.oauthAccounts.push(entry)` then `save()` sends `$push`, so two writers keep both entries. `doc.oauthAccounts = doc.oauthAccounts.filter(…)` or `= [...doc.oauthAccounts, entry]` sends `$set` of the whole array, so an unlink silently restores a provider link, or a fresh link goes missing. Sessions and one-time tokens are their own rows, one per session, so there is nothing to rebuild.

A closing order matters: adding a unique index **before** the error interpreter knows a duplicate-key error converts a data bug into an availability bug, a 500 on an ordinary signup.

Its race file is `tests/integration/auth-races.test.ts` (signup, login, session revocation, one-time reset tokens, the limiter proof), with `tests/support/race.ts`. See [Concurrency Testing](../build/concurrency-testing.md).

## Naming its operations {#operation-names}

A login step is `POST /account/login/<step>` with the operationId `login<Step>` and no flag: `/account/login/restore`, `loginRestore`. The two writes that make a named thing keep the domain verb on the noun: `POST /account/2fa/backup-codes` is `regenerateBackupCodes`, and `POST /account/password/reset` is `requestPasswordReset`.

[OpenAPI Workflow](../build/openapi-workflow.md) also says how the session credential is declared: `[{cookieAuth: []}]` names the `__Host-session` cookie (the refresh token in `jwt` mode, the session id in `cookie` mode), required on the observability SSE stream, since `EventSource` cannot set a header.

See [OpenAPI Workflow](../build/openapi-workflow.md).

## Its request bodies in the contract walk

The walk ([Contract request data](../build/contract-request-data.md)) cannot reach a 2xx on `signup`, `changePassword` or `confirmPasswordReset` with generated bodies alone:

- `SignupBody.passwordConfirm` has its own `.min(8)` and no `.refine()` tying it to `password`; the "must match" rule lives in application code. `FIELD_OVERRIDES` relinks `passwordConfirm = payload.password` for those three operations, except in the one case where the confirmation is the field under test.
- A legal body can still meet a wrong password; those operations are named in `NEEDS_STATE_OR_SIGNATURE`.

## Its export schema and the schemas it owns

- `AccountExportResponse` lives in `account/openapi.yaml` as a stub (`exportedAt`, `profile`); each contributing module adds its part, and the bundler assembles the response ([Contract fragmentation: state](../build/contract-fragmentation-state.md)). The password fields are `account`'s own.
- It declares two tags, `Auth` and `Account`, over one base path.
- `access` and `account` both extend `AccountView` (`GET /account`): `access` adds the abilities, `account` the idle clock and the lock date.
- The `x-redirect-query` example is the OAuth callback's `error` (`account/openapi.yaml`, the redirect's `?error=` codes), read by both repos' generated `REDIRECT_QUERY_ENUMS`.

## Its OAuth port and development double

`account/oauth/` is the worked example of a `providers/` folder ([Module lifecycle](../build/module-lifecycle.md)), and the OAuth provider port is one of the ports that closes an import ([Dependency graph](../build/dependency-graph.md)). `account/development.ts` registers the OAuth `fake`, which says "signed in"; it is the one development double the build ships ([Test doubles](../build/test-doubles.md)).

## Removing it

`rm -rf src/modules/{access,account,users}` is the set the removal drill uses, because `account → users`, `account → access` and `users → access` are declared edges ([Module removal](../build/module-removal.md)).

## Its idempotency

`POST /account/signup` takes the `Idempotency-Key`: a retried signup must not create two accounts, and the memory is keyed by the caller's address while there is no account yet. A refresh, 2FA setup and its backup codes answer a one-time secret, so they take no key (a refresh retried past the rotation grace is read as theft, by design). A password reset, an email change and `DELETE /account` are harmless to repeat, and a mail resend answers its second call 429. See [Idempotency: named exceptions](../understand/idempotency.md#named-exceptions).

## Its manifest and the `account ↔ users` cycle

`account/module.yaml` is the worked example of `dependsOn`: `access` (`rolesOf`, `holdsStaffRole`, `grantableRoles`) and `users` (the User document, the repo's one shared kernel). `account ↔ users` is the example of a two-module cycle one function creates ([Dependency graph](../build/dependency-graph.md)).

## Its module header

Its header docblock is the worked `@module` example: "Authentication and the account lifecycle", owning the address book, sharing the User document with `users`, reaching far through `POST /account/export` ([Code comments](../build/code-comments.md)).

## Its rows in the attack tables

The rows of [Client-side](../understand/defences/client-side.md) and [Data layer](../understand/defences/data-layer.md) that only a tier with sign-in has:

| Attack                            | How it works                                                                 | This backend's half                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cross-site request forgery (CSRF) | cookies auto-attached to a cross-site form or fetch; no token, no `SameSite` | **In `jwt` mode no ambient cookie authenticates a mutation, refresh, logout and the provider-connect callback aside.** Every other write requires an `Authorization: Bearer` header, which the browser never attaches on its own — only code the frontend runs can. (In `cookie` mode the session cookie does authenticate writes, so every one of them checks the `Origin` instead — see [the two modes](../understand/defences/authentication.md).) The refresh cookie the browser DOES send automatically is read by `POST /account/refresh` (which MINTS a token rather than acting on one), `POST /account/logout` and the one SSE stream, and all three refuse a request naming a foreign `Origin`. The provider-connect callback reads it too, to check that the browser is signed in as the account that started; its `state` cookie and one-time link token guard it. The frontend's half is attaching the header — `boilerplate-vue-frontend/src/infrastructure/http/interceptors.ts#onRequest`. |
| Login CSRF                        | a forged login form lands the victim in the attacker's session               | The OAuth callback is the case that matters: a double-submit `state` cookie, minted and set in the same response that hands it to the provider, and the callback rejects a mismatch with 400 — `account/oauth/state.ts`, `account/controllers/get-oauth-callback.ts`. The frontend's only role is the top-level navigation that starts the dance.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Cookie flag omissions             | missing `HttpOnly`, `Secure`, `SameSite`                                     | The refresh cookie (`__Host-session`) is `httpOnly`, `sameSite: 'lax'`, `Secure` everywhere, `Path=/`, no `Domain` (the `__Host-` prefix). The `__Host-isAuth` UI hint set alongside it is `Secure` but not `httpOnly` — it carries no credential — `account/session/cookies.ts`. See [Taking the session](../understand/defences/authentication.md#taking-the-session).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Open redirect                     | `?next=` not validated; used for phishing and OAuth token theft              | **Closed here.** The redirect URI and post-login URL are both derived from server config, never from the request or the provider's answer — `account/oauth/config.ts#oauthRedirectUri`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Sensitive data in client storage  | tokens in `localStorage`, PII in IndexedDB                                   | Shared. This API's part is keeping the REFRESH token in an `httpOnly` cookie the frontend cannot read at all — `account/session/cookies.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

| Attack              | How it works                            | This backend's half                                                                                                                                                                                                             |
| ------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secrets in database | third-party tokens in plaintext columns | Session, reset and restore tokens are stored as sha256 digests; backup codes as salted `scrypt`; a TOTP device secret is AES-256-GCM under a versioned key — `src/infrastructure/security/hash-token.ts`, `account/two-factor/` |

### Denial of service

Rows of [Denial of service](../understand/defences/denial-of-service.md) that only a tier with sign-in has, or where this module words the answer itself.

| Attack              | How it works                                                                                                            | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Held live streams   | one account opens `GET /observability/events` again and again; the request limiter counts opens, never held connections | `NODE_SSE_MAX_STREAMS_PER_USER` (default 12) and `NODE_SSE_MAX_STREAMS` (default 2000), counted per process in `infrastructure/http/sse.ts`: the extra open answers 429 (per account) or 503 (process full), both with `Retry-After`, and the slot returns when the stream ends. With several replicas (an orchestrator), the caps apply per replica.                                                                                                                                                                                                                                                                                                                                                                |
| Account lockout DoS | the attacker locks victims out by guessing                                                                              | The per-account budget can be spent by a stranger, so the owner keeps a way around it (a familiar-device cookie) and the throttle lifts by itself — see [Account lockout as DoS](../understand/defences/authentication.md#guessing-the-credential).                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Email / SMS bombing | unlimited resend endpoints; SMS pumping (toll fraud)                                                                    | `resetRequestLimiters` on `/reset`, `credentialLimiters` on the 2FA send route (the two account resends take no secret, so they carry only a cooldown and the mailbox budget); `mfaSendLimiter` bounds outbound codes separately from guesses — `account/rate-limits.ts`. A limiter alone is not enough where a SUCCESS is the expensive call, since `skipSuccessfulRequests` means only failures spend the budget — so the re-send endpoints carry their own cooldown, and every mail to one mailbox spends a long-window budget on its canonical address; see [Mail to one mailbox](../understand/security-auth.md#mail-to-one-mailbox-—-the-victim-s-budget). SMS pumping has no surface: there is no SMS factor. |

### Disclosure

Rows of [Disclosure](../understand/defences/disclosure.md) that only a tier with sign-in has, or where this module words the answer itself.

| Attack                             | How it works                                                        | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Debug / diagnostic endpoints       | profilers, debug consoles, `/actuator`, `/__debug__`                | Routes are mounted from each module's own manifest, so there is no undeclared route to find — `app/routes.ts`, `kernel/registry.ts`. The one test-only surface (`/__test/*`) is not in `src/` at all: it lives in `scenarios/support/demo.ts`, which the production image does not copy, and `createApp` mounts it only when `scenarios/run-server.ts` passes it in.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Enumeration via responses          | status codes, messages or timing reveal existence                   | Login and reset answer the same shape whether or not the account exists; signup deliberately does not (`409` for a taken address) — see [Knowing an account exists](../understand/defences/authentication.md#knowing-an-account-exists).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Sensitive data in URLs             | tokens or emails in query strings reach logs, referrer, history     | Reset, verification, restore and email-change tokens travel in the URL FRAGMENT (`#token=`): a browser never sends a fragment to a server (RFC 3986 §3.5), so it reaches no access log, proxy log or `Referer`. The confirm page reads it and clears it (`router.replace`) before the exchange request. They are also single-use and time-boxed. No credential is ever a query parameter — `account/config.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Referrer leakage                   | no `Referrer-Policy`; outbound links from private pages             | `helmet()` sets `Referrer-Policy: no-referrer` — `app/security.ts`. The frontend's static server sets the equivalent for the pages this app never touches.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Sensitive data in logs             | request bodies, tokens, card numbers written verbatim               | Two separate policies, kept separate on purpose. Credentials are REPLACED — never hashed-and-kept: by exact name (`SENSITIVE_FIELDS`, kept in `infrastructure/adapters/log-scrub.ts` so the log and the span read one list: `key`, `linkUrl`, `challenge`, `verifier`, `iban`, ...) and by fragment anywhere in the name (`SENSITIVE_KEY_FRAGMENTS`: `password`, `secret`, `token`, `signature`, `otpauth`, `backupcode`), so `resetToken` and `passwordPolicy` both go. A credential's own shape is hidden in every string wherever it sits, whatever the key: an API key (`sk_` + 8 + `_` + 43 characters), a personal token (`pat_`, the same layout) or a session id (`ses_` + 43) loses its secret part and keeps its prefix, so the public name of a key (`sk_a1b2c3d4_[REDACTED]`) still says which one to revoke. It holds in `plain` mode too, and covers a request path in a headline or an audit row's `metadata.route`. Never a bare `code`, and no broad `code\|key\|link` pattern: it would eat `statusCode` and `idempotencyKey`. `PERSONAL_FIELDS` (`email`, `ip`, `phone`, `street`, `zip`, `fullname`) are HASHED by default, so a trace stays followable; a mail recipient is logged under `email`, and `to` stays readable as a transition key. No top-level `stack` outside a relaxed environment; a body-parser error logs its `type` only, an error is scrubbed once, in the logger's serializer (`serializeError`), so every path gets it: a Mongo error keeps its name, code and stack frames (never its message), a mail-transport error keeps its codes and loses the SMTP server's reply, and the email and IP addresses left in any other message or headline are replaced by the same keyed digest the `email` field gets, lowercased first so the two correlate. A span's error text is cut the same way before export (type only outside development and test). An Error passed as log metadata (`logger.error('text', error)`) is put back under `error` before the scrub, so winston's own merge of its fields cannot carry a Mongo `errmsg` past it. A span's caller address follows the same `NODE_LOG_PERSONAL_FIELDS` mode as the log's `ip` (digest, `[REDACTED]` or plain), and the `email`, `code` and `state` query parameters (`traceUrlSecrets`), with every parameter whose name the log hides (`api_key`, `access_token`), by `REDACTED` (the OTel `url.query` marker, used in `url.path` too; `[REDACTED]` everywhere else), a key's, a personal token's or a session id's shape hidden in the path (`url.path`), a parameter name or a value, with an email or IP address in the value of any other parameter replaced by the same stand-in (both pinned by the `kind: traceUrl` rows of the shared cases). A non-database error keeps `code`, `errno`, `syscall` and `status` (`serializeError`'s allowlist), nothing else it carries. Every log line carries the active span's `trace_id` and `span_id`. An email job logs its `templateName` — `infrastructure/adapters/logger.ts`, `infrastructure/adapters/log-scrub.ts`, `infrastructure/runtime/span-scrub.ts`, `app/error-handling.ts` |
| Log exposure                       | a log viewer without auth; logs in a public bucket                  | Logs go to stdout; where they are shipped is the deployment's. The SSE stream that exposes process metrics requires `read:ObservabilitySnapshot` — see [Real-time](../understand/defences/real-time.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Metrics / health endpoints exposed | `/metrics` or `/health` with dependency detail on the public origin | `/metrics` is behind `NODE_METRICS_TOKEN`, compared with `timingSafeEqual` and DENIED by default when unset — `metrics-scraper.ts#isMetricsScraper`. The detailed overview sits behind a permission key; the bare liveness probe is deliberately public and says nothing but "up".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

### Files and uploads

Rows of [Files and uploads](../understand/defences/files-and-uploads.md) that only a tier with sign-in has, or where this module words the answer itself.

| Attack                                                       | How it works                                                                                                                                      | This boilerplate                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Remote file inclusion (RFI)                                  | `?page=http://evil/shell`                                                                                                                         | No surface, same reason — and the two outbound fetches that take a URL from outside (a webhook subscriber's, and the avatar download at OAuth signup) both go through the SSRF guard, see [SSRF](../understand/defences/ssrf.md).                                               |
| Orphaned files never reclaimed                               | replacing an image forever, or deleting the row, leaves the old bytes                                                                             | `imageStore.remove(old)` runs after the save that overwrote a user's avatar, and again on a HARD delete — never on a soft delete, which is a restore waiting to happen. Bounds one account to its one CURRENT image, not every image it ever held — `users/services/update.ts`. |
| Point an image field at another record's file, then clear it | the next replace deletes "the old image", now someone else's; two requests per image                                                              | a string `imageUrl` is a `422` before any service runs; `readUploadedImage` drops a body string it is ever handed                                                                                                                                                               |
| The same through a multipart `imageUrl` text part            | multipart bodies validate against the same JSON schema, so the text part reached the same fallback                                                | same schema, same `422`; `tests/integration/image-acl.test.ts` drives every door in both encodings                                                                                                                                                                              |
| A stranger fills the disk through `POST /account/signup`     | the one upload route with no account behind it: 20 uploads of 5 MB a minute per IP (`NODE_UPLOAD_RATE_LIMIT_MAX`) with the default `none` antibot | signup is JSON-only and mounts no upload middleware; the avatar is a follow-up `PATCH /account`                                                                                                                                                                                 |

### HTTP and caches

Rows of [HTTP and caches](../understand/defences/http-and-caches.md) that only a tier with sign-in has, or where this module words the answer itself.

| Attack                                      | How it works                                                                     | This boilerplate                                                                                                                          |
| ------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Cache serves the wrong caller (cookie mode) | the session cookie picks the answer, but the cache keys on neither it nor `Vary` | `getAuth` adds `Vary: Cookie` in cookie mode (`authorizations.ts#getAuth`); `Authorization` and `Accept-Language` are named by `setCache` |

### Human and social

Rows of [Human and social](../understand/defences/human-and-social.md) that only a tier with sign-in has, or where this module words the answer itself.

| Attack                          | How it works                                                           | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phishing                        | a look-alike domain and an urgent message                              | Cannot be prevented here. What it is WORTH is reduced: TOTP means a captured password is one factor, and step-up means the captured session still cannot change the email or delete the account — see [Step-up authentication](../understand/defences/authentication.md#step-up-authentication).                                                                                                                                                                                                                                                                                                                                                   |
| Homograph / IDN attack          | a domain visually identical in Unicode                                 | DNS and the registrar. Every link this app sends is built from `NODE_FRONTEND_URL`, so a genuine mail never points anywhere else — `account/emails.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Consent phishing                | an OAuth app that looks legitimate harvests scopes                     | No surface: this application is an OAuth CLIENT, never a provider, so there is no consent screen here to imitate.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Pretexting support              | a fake identity persuades staff to reset a password or change an email | There is nothing for staff to be talked into: no staff route sets a password, clears a second factor or changes an email (`update:User` covers profile fields only), so a convincing story has no button to reach. The owner uses "forgot password" and the confirm link like anyone. A lost authenticator plus lost backup codes is a technician's hand edit in the database ([the procedure](../operate/locked-out-account.md)), with no app path and no recovery feature to abuse. There is intentionally no self-service email reset either, because that would reduce 2FA to mailbox possession, the exact thing it exists to defend against. |
| MFA fatigue                     | repeated push prompts until one is approved                            | Out of reach by construction — no push factor exists. See [The second factor](../understand/defences/authentication.md#the-second-factor).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Shoulder surfing / device theft | physical access to an unlocked device                                  | Refresh tokens are revocable per session, so a lost device can be cut off without changing the password — `account/routes.ts`' session management, behind step-up.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

### Infrastructure

Rows of [Infrastructure](../understand/defences/infrastructure.md) that only a tier with sign-in has, or where this module words the answer itself.

| Attack                              | How it works                                       | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Security misconfiguration           | debug on, sample apps, permissive ACLs left as-is  | The app refuses to start if `NODE_TOKEN_ACCESS` / `NODE_TOKEN_REFRESH` (only in `jwt` session mode: a `cookie` deployment signs nothing) / `NODE_TOTP_ENCRYPTION_KEY` / `NODE_METRICS_TOKEN` (and, in production only, `NODE_DEVICE_COOKIE_SECRET`) are unset, still the shipped placeholder, or not 32+ bytes of hex or base64 (`NODE_METRICS_TOKEN` may stay unset — the app boots and the metrics route answers 503 — but not be weak); also on a missing `NODE_URL`, a production `NODE_CORS_ORIGIN` or `NODE_FRONTEND_URL` that is unset or empty (an explicit localhost value is accepted), an SMTP host configured without its credentials, and a production RabbitMQ login that is unset or `guest` when the URL is built from parts — `infrastructure/config/define.ts` owns the mechanism, each module's `config` slice owns its own variables, `app/config.ts` lists the app's own and SMTP's                                                                                                                                                                                                                                                                                                                                                                                       |
| Secrets in environment / images     | `.env` in the repo, `ENV` in a Dockerfile, CI logs | In production every credential and key is a file mounted into only the services that need it, not an environment variable — `docker inspect` shows none (`OTEL_EXPORTER_OTLP_HEADERS`, which the trace exporter reads from the environment itself, has a file form too: `NODE_OTEL_EXPORTER_OTLP_HEADERS_FILE`, [OpenTelemetry](../operate/opentelemetry.md#configuration)), and the Mongo root password is not in the app at all ([Secrets](../operate/first-deploy.md#secrets)). One exception: the bundled Garage's key (`media` service) is a plain environment variable (`MEDIA_SECRET_KEY`, also in `docker inspect`), because Garage reads its default key only from the environment and its image has no shell to read a file with; the app and the workers still read the same key as a file. Starting Garage without that default key, and creating the bucket and key through its admin API from `setup`, is the hardening path if it matters ([Garage](../operate/garage.md)). `.dockerignore` keeps `.git`, `.env`, coverage and reports out of the image. The seed interlock refuses production outright, and refuses everywhere else too when any seed account is still logging in with its committed, public fallback password — `scenarios/apply.ts`, `scenarios/accounts.ts` |
| Time / clock drift                  | token expiry and log ordering become unreliable    | The TOTP window tolerance absorbs small drift — `account/two-factor/totp.ts`. NTP on the host is the deployment's: [Clock](../operate/deployment-hardening.md#clock).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| No WAF / rate limiting at the edge  | every request reaches the app                      | Partly closed here: a global per-address burst brake (`infrastructure/http/middlewares/rate-limit.ts`) plus credential-specific budgets (`account/rate-limits.ts`). The edge half, and the hop-count trap that comes with adding one, is [Edge rate limiting](../operate/deployment-hardening.md#edge-rate-limiting-and-waf).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Insufficient logging and monitoring | no audit trail, no alerts, logs unretained         | Every limiter's 429 logs at `warn` and counts in `rate_limit_refusals_total`, audited or not — the global limiter mounts BEFORE the request logger, so its refusal gets no access line and that `warn` is its only log record, while a route limiter runs after the logger, so its 429 gets an access line too — `rate-limit.ts#refuseRateLimited`. Three 429s are not a limiter's: the cap on one account's live streams (`http/sse.ts`), a mail asked again too soon (`account/cooldown.ts`) and a locked second factor (`account/services/two-factor-outcomes.ts`). They are not counted there; each leaves its access line, at `warn`. The `security.rules` group (`docker/observability/prometheus.alert-rules.root.yaml`) covers 401/403 and limiter signals; the login and 2FA alerts are `account.rules` (`account/alerts.yaml`) and the audit-sink alert is `audit-logs.rules` (`audit-logs/alerts.yaml`); every container's log files are size-capped. Auditable actions are a closed union the compiler enforces, and `tests/cross-cutting/audit-actions.test.ts` keeps two modules from claiming the same action.                                                                                                                                                                  |

### Human and social: the blast radius

Where sign-in is a password, a phished credential is not a full takeover: two factors, short-lived access tokens, step-up on anything that matters and revocable sessions each convert "compromised" into "compromised, and here is exactly how far it got". No staff route sets a password, clears a second factor or changes an email, so a convincing pretext has no button to press. See [Authentication](../understand/defences/authentication.md).

### Email

Rows of [Email](../understand/defences/email.md) that only a tier with sign-in has.

| Attack                       | How it works                                                   | This boilerplate                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unverified email at signup   | an address typed at signup is not yet proof the person owns it | An unproven address holds no more than a guest does. One never proven is locked, then erased. It is proven by `POST /account/email-verification/confirm`, or by spending a password-reset token, which proves the mailbox too (`completePasswordReset` calls `markVerified`) — `account/services/`                                                                           |
| Link poisoning               | links built from the `Host` header point at the attacker       | Every link in an email is `NODE_FRONTEND_URL` plus a route and a token in the URL fragment (`#token=`) — the `Host` header is never used to build a link; analytics (`analytics/index.ts`) and OTel (`otel-sdk.ts`) read it for their own records — `account/emails.ts`. Same answer as [Host header injection](../understand/defences/injection.md#into-a-path-or-a-model). |
| Notification content leakage | order details or codes in a plaintext preview                  | The secrets an email carries are a delivered 2FA code and the token in a reset, setup, verify or restore link; each is single-use, time-boxed and spent or deleted the moment it is used — `account/two-factor/delivered-codes.ts`, `account/services/tokens.ts#spendLiveToken`                                                                                              |

## Its API-standard exceptions

Rows of the exceptions table in [API standards](../understand/api-standards.md), with the columns the table has: id, the rule, what the endpoint does, why, source.

| id                   | Standard says                                                                                                                                                                                 | We do                                                                                                                                                                                                         | Why                                                                                                                                                                                                                                                                                                                                                            | Source                                                                                                                                                             |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `oauth-callback-get` | RFC 9110 §9.2.1: a GET is safe, it changes nothing                                                                                                                                            | `GET /account/oauth/{provider}/callback` sets a session                                                                                                                                                       | the identity provider redirects the browser, and a redirect is a GET; the method is not ours to choose. The `state` cookie is the CSRF guard: [OAuth](../modules/account-oauth.md#the-endpoint-surface-and-how-failure-travels)                                                                                                                                | from memory (RFC 6749 §3.1.2)                                                                                                                                      |
| `signup-refusal-201` | RFC 9110 §15.3.2: a 201 means created                                                                                                                                                         | when antibot rung 2 (`NODE_ANTIBOT_EMAIL_POLICY`) refuses an address, `POST /account/signup` still answers 201 with the account body and `Location: /account`; nothing is stored and no session cookie is set | a bot must not learn its address was refused. Only the missing `Set-Cookie` tells the two apart; rung 2 is off by default: [Deliberate exceptions](../understand/write-methods.md#deliberate-exceptions)                                                                                                                                                       | verified: https://www.rfc-editor.org/rfc/rfc9110#section-15.3.2                                                                                                    |
| `collection-delete`  | AIP-135: a Delete names one resource. Deleting many is a custom POST: `:batchDelete` with the names (AIP-235, "POST (not DELETE)"), or `:purge` with a filter and a `force` dry run (AIP-165) | `DELETE` on the collection empties the caller's own rows: `DELETE /account/sessions` (204, every session ends)                                                                                                | RFC 9110 §9.3.5 lets a DELETE target any resource, a collection included, and RFC ranks above AIP. The caller removes all of its own rows, not a named set or a filter over thousands, so neither batch nor purge fits. GitHub's remove-all-labels is the same shape. use an action instead: [DELETE — remove](../understand/write-methods.md#delete-—-remove) | verified 2026-11-08: https://google.aip.dev/135, https://google.aip.dev/165, https://google.aip.dev/235, GitHub labels API, Shopify ajax cart; Solidus from memory |

`GET /account` changes `lastActiveAt` on every read, so its ETag changes on every read: `no-store`, forced read, and nobody polls it.

## Mutation testing its login service

`services/login.ts` is the worked example of blast-radius ordering (a login service at 53% mattered more than a lower-scoring model) and of a fast mutant run ([Mutation testing ratchet](../build/mutation-testing-ratchet.md), [Running mutation tests](../build/mutation-testing-running.md)).

## Its signup-consent checkbox

The mandatory signup-consent checkbox is the example of a rule spanning both repos with one home ([AI auditing](../build/ai-auditing.md)).

## Its dynamic import in tests

`tests/integration/` holds the dynamic `await import(...)` that the `isolatedModules` note protects ([Unit testing](../build/unit-testing.md)).

## What it adds to the shared extension points and pages

- `accountView`: members other modules add to `GET /account` and the sign-in answers, read by `account`'s `accountViewOf`. No test yet. See [Extension points](../understand/extension-points.md).
- Its `personalData.minimise` hooks and `PersonalDataSubject.emailVerified` (a section that matches rows by address answers an export only when it is true) are read by `users` for the inactive-account reap; tests: `src/modules/users/tests/integration/minimise.test.ts`, `src/modules/account/tests/integration/export.test.ts`.
- External services: social login lives in `src/modules/account/oauth/providers/` (`google`, `github`; any OIDC-shaped provider fits the same port, e.g. Apple, Microsoft, GitLab, Keycloak, Authentik), and an unconfigured provider is treated as absent. See [External services](../understand/external-services.md).
- Reading it: it is the biggest and least typical module (JWT, cookies, sessions, tokens, 2FA, OAuth), so read `notes` first. See [Reading path](../understand/reading-path.md).
- Its export runs on the `heavy` worker. See [Scaling](../understand/scaling.md).

### Injection

Rows of [Injection](../understand/defences/injection.md) that only a tier with sign-in has, or where this module words the answer itself.

| Attack                             | How it works                                                                     | This boilerplate                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NoSQL injection                    | a JSON body carrying `$gt`, `$ne`, `$where`, `$regex` into a filter object       | An operator object fails `z.string()` before it can reach a filter. `POST /account/login` reads `email` raw and the SERVICE parses it against `LoginBody` before querying — `infrastructure/http/controller.ts#parseBody`, `account/services/login.ts#login`                                                                                                                       |
| Aggregation / pipeline injection   | user-controlled field names or stages reach an aggregation                       | No stage, field name or `$expr` operand is ever built from request input; the `$expr` uses compare stored fields to each other or to a validated number or date — `users/repository.ts`                                                                                                                                                                                            |
| Mass assignment / autobinding      | a request body bound straight to a model; `role`, `price`, `ownerId` overwritten | Two layers. Every body schema is `.strict()` (`orval.config.ts#override.zod.strict.body`), so an unknown key answers 422 instead of being silently stripped — and even a declared-but-unwanted key has no assignment to reach, because `users/services/update.ts#update` assigns field by field.                                                                                   |
| Mass assignment — privilege fields | `role=admin` in a profile update                                                 | the request schema of `PUT /account`, parsed at the edge in `update-account.ts`, is strict and scoped to named fields; `role`, `active` and `password` are not among them, so a user cannot promote themselves — refused with 422, not silently ignored — `account/controllers/update-account.ts`                                                                                  |
| Host header injection              | absolute URLs, reset links or cache keys built from `Host`                       | The `Host` header is read only for telemetry — analytics (`analytics/index.ts`) and OTel (`runtime/otel-sdk.ts`) — never to build a link, a redirect or a cache key. Every generated link is built from `NODE_URL` / `NODE_FRONTEND_URL` — `account/emails.ts`, `account/oauth/config.ts`                                                                                          |
| Path / URL parameter injection     | a user value concatenated into a filesystem path or an internal URL              | The client's filename is discarded whole: the staged name is 16 random bytes of hex plus an extension from a closed set (`infrastructure/http/middlewares/upload.ts#resolveUploadFilename`) and the served name is server-derived, `<ownerId>-<digest hash>` — see [Files and uploads](../understand/defences/files-and-uploads.md#where-it-gets-stored-and-where-it-is-read-from) |

## Its kernel file in Modules and tiers

- `authentication.ts` — the socket `account` plugs into, so guards need no module import. See [Modules and tiers](../understand/modules-tiers.md).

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
