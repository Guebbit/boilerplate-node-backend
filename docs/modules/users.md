---
type: concept
audience: [developer]
---

# users

Admin-side user management; the self-service half is account.

::: tip At a glance
**Owns** — the user record: email, password hash, the second-factor and linked-provider material, and the session epoch. Credentials stay on the record on purpose: bounded, read at login, dying with the user ([why](./account-two-factor.md#what-the-user-document-carries)). Sessions and one-time tokens are [`account`](./account.md)'s own collections.
**Depends on** — [`access`](./access.md), for the role half of a write: the role lives in a membership, never on the record; and [`site`](./site.md), for the privacy link its mails carry. Authentication is next door in [`account`](./account.md).
**Breaks if you change** — the credential fields (password, second factors, linked providers, the epoch). `account` reads and writes them, and it is the repo's only shared-kernel edge.
:::

## Its neighbourhood

<!-- module-graph:users:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    users["users<br/><i>this module</i>"]
    access["access"]
    account["account"]
    api_keys["api-keys"]
    personal_tokens["personal-tokens"]

    account --> users
    api_keys --> users
    personal_tokens --> users
    users --> access
    users -. "user.deactivated" .-> account
    users -. "user.deletion_canceled" .-> account
    users -. "user.setup_requested" .-> account
    users -. "user.deactivated" .-> api_keys
    users -. "user.deletion_scheduled" .-> api_keys
    users -. "user.removed" .-> api_keys
    users -. "user.role_changed" .-> api_keys

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class access,account,api_keys,personal_tokens generic;
    class users centre;
```

<!-- module-graph:users:end -->

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule          | Set            | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                                                                                                    |
| ------------- | -------------- | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read:User`   | `UserDisplay`  | —       | —            | —          | —         | ✅        | —        | ✅          | ✅      | —          | ✅         | Read other people's accounts. Reading your own is `account`, not a key.                                                                                 |
| `create:User` | `UserCreation` | —       | —            | —          | —         | —         | —        | ✅          | ✅      | —          | ✅         | Create an account for someone else.                                                                                                                     |
| `update:User` | `UserEditing`  | —       | —            | —          | —         | ✅        | —        | ✅          | ✅      | —          | ✅         | Change someone else's profile: username, image, locale, phone, website. Never a credential, never `active`, and never the role (that is `assign:Role`). |
| `ban:User`    | `UserBanning`  | —       | —            | —          | —         | —         | —        | ✅          | ✅      | —          | ✅         | Deactivate someone else's account, or lift the deactivation.                                                                                            |
| `delete:User` | `UserErasure`  | —       | —            | —          | —         | —         | —        | ✅ ⚡c      | ✅ ⚡c  | —          | —          | Erase someone else's account.                                                                                                                           |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## The story

A user record with an email and a password hash is the same problem in every application that
has ever had one. Nothing about it differentiates this deployment — which is exactly
what `generic` means, and why no aggregate belongs here however central the record feels.

The record carries no role: a staff role is a membership in [`access`](./access.md), and a
customer is whoever has no membership. See [Authorization](../understand/authorization.md) for where
the decision actually gets made.

**Authentication is not here.** Signup, login, password reset, sessions and the one-time-token lifecycle all live in
[`account`](./account.md), which is a _second service over this same collection_. That split is why
this module's barrel is the widest in the repo: `account` needs more of it to authenticate the same
document. What a barrel publishes, and the deny-list that holds even here, is
[Published language](../understand/strategic-ddd.md#_5-published-language-—-the-barrel). Every read or
write goes through a service, never the collection directly: `userService` for a sibling,
`accountUserService` (`friends/account.ts`) for `account`.

::: tip Why two modules and not one
`/users` and `/account` are different mounts. Merging them
would collapse two URL surfaces into one module for no gain — and the cost of keeping them apart is
visible on the map as an `account → users` arrow, which this page labels `shared-kernel`, rather than hidden inside a barrel.
:::

Several modules depend on this one and it depends only on `access` and `site`, so it sits near the bottom of the graph —
see the generated diagram above for exactly which ones, and which declare a `personalData.erase` hook; that
list is checked on every regenerate, so it is never repeated by hand here.

## The pipeline

One collection, two services over it: `/users` (admin) and `/account` (signup, login, reset) both
write through a service, never the collection directly (`userService`, and `accountUserService` for `account`).

One read leaves the module for a page: `users.total`, the live accounts (not soft-deleted) the observability overview shows,
declared in the manifest and counted here. `deletedAt` is not indexed, so it scans the collection, only when that page is opened.
See [What other modules add to the overview](./observability.md#overview-figures).

`PUT /users/{id}` replaces the record (a field left out reverts to its default); `PATCH /users/{id}`
merges (a field left out keeps its current value). Neither carries the role: that has its own door
([The role door](#the-role-door)). The same replace/merge split
[`request-flow.md`](../understand/request-flow.md) documents for the rest of the API, through the same
shared factory.

**What an edit needs, beyond the route's key.** Two rules sit in `services/update.ts` and
`services/remove.ts`, asked before anything is written:

| Rule                           | Refusal                                            | Why                                                   |
| ------------------------------ | -------------------------------------------------- | ----------------------------------------------------- |
| the account holds a staff role | `403 ROLE_MANAGEMENT_REQUIRED`                     | [R1](access.md#protecting-people)                     |
| handing a role out (create)    | `403 ROLE_MANAGEMENT_REQUIRED`, or `422` on `role` | only a holder of `assign:Role` hands out a staff role |

The same protection covers soft delete, hard delete, restore and the activate / deactivate switch. A
refused attempt on a staff account is audited as `security.forbidden` with
`metadata.reason: role_protected` and the marker `metadata.tenantRule: true`, which keeps the row off
the platform operator's incident view.

`active` is not a field of a user's `PUT` / `PATCH`: here the flip ends sessions and needs its own
permission, so it is an action endpoint ([Activating and deactivating](#activating-and-deactivating)).
A flag with no such effect stays a field
(the [action-or-field test](../understand/write-methods.md#action-or-field)).

**The fresh-login step-up** asks only a caller holding `assign:Role`, and only when the write changes
who holds powers: a create that names a role or starts deactivated, a call to `activate` /
`deactivate`, or any call to the role door (which carries its own, on the key). A caller without
`assign:Role` is never asked, and is refused with the audited `403 ROLE_MANAGEMENT_REQUIRED` instead.
An API key can never step up, so a key reaching a step-up guard is refused `403 FORBIDDEN` (audited as
`credential_cannot_step_up`), not told to log in again.

### Creating with a role

An account and its role live in two collections (`users`, and `access`' memberships), and an admin
create touches both. It is **one transaction**, with the grant checked first:

```mermaid
sequenceDiagram
    participant A as admin create
    participant X as access (grant check)
    participant D as database
    A->>X: grantRefusalAudited(role)
    X-->>A: refused? audited as a failed grant, 403 or 422, nothing written
    A->>D: transaction: save user, upsert membership
    D-->>A: commit, or roll both back
    A->>A: audit the grant, then react (image, sessions, setup mail)
```

- **Before any write**, the grant is validated (a role that exists, a granter who holds
  `assign:Role`) and a refusal is audited as `access.role.assigned` / `failure`, even though no account
  exists yet to point at.
- **One commit.** A failure of the role write rolls the account write back: no row left holding an
  email with no role.
- **Audit after commit.** The success row for the grant is written once the transaction has
  committed, because it is not true before.
- **Self-service and OAuth signup follow the same shape** (see [`account`](./account.md)): the row
  and its starting role commit together or not at all.

### The role door

`POST /users/{id}/assign-role {role}` and `POST /users/{id}/revoke-role` are the only way an existing
account is given a staff role or loses one (`services/role.ts`, public as `userService.assignUserRole`
and `revokeUserRole`). Each is a state change with its own check and audit row, so it is a POST pair
([a toggle is a pair of actions](../understand/write-methods.md#a-toggle-is-a-pair-of-actions)):

| Call                                   | Answers                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------ |
| `assign-role`, a role the account has  | `409 USER_ROLE_ALREADY_ASSIGNED`, nothing written or audited                         |
| `assign-role`, a different role        | 200: it replaces the one held; two callers naming different roles, the last one wins |
| `assign-role`, a name nobody can have  | `422` on `role`, audited as a failed `access.role.assigned`                          |
| `revoke-role`, an account with no role | `409 USER_ROLE_NOT_ASSIGNED`                                                         |
| a caller without `assign:Role`         | `403 ROLE_MANAGEMENT_REQUIRED` (the rule's own `deniedCode`)                         |
| an API key                             | `401`, from `isAuth`: the door is session-only, before any permission is asked       |
| a stale session                        | `401 REAUTH_REQUIRED`: `assign:Role` is `stepUp: critical`, asked of a repeat too    |

- **Session only.** The door is its own router (`role-routes.ts`), mounted after the rest of `/users`
  behind `getAuth, isAuth` instead of `isAuthOrCredential`: `assign:Role` is `credential: false`, so a
  key is never let in. `isAuth` refuses a caller with no session `401`, and the contract lists only
  `bearerAuth` on both operations.
- **Judged by the grant, not the protection.** The door is not a row of the account-protection list:
  a holder of `assign:Role` passes that anyway, and nobody else reaches the door.
- **No `If-Match`.** Last write wins between two different roles. The write still moves the row's
  `editRevision` (the role lives in a membership, so the stamp is touched on purpose), so an edit
  holding an older tag is refused.
- **One commit, audit after.** The stamp and the membership write share one transaction; the
  `access.role.assigned` / `access.role.revoked` row is written once it has committed.

**Credentials are the owner's alone.** `POST /users` takes no password: the account is created
without one and always mails a setup link that works for 7 days (`USER_SETUP_REQUESTED`, handled in
[`account`](./account.md); it rides the [outbox](../understand/outbox.md) in the account's own
transaction, so a lost mail is retried and a refused grant sends none), so no administrator ever types, sees or resets another person's
password, second factor or sign-in email. The setup page is where its holder accepts the Terms
(see [`account`](./account.md)); creating the row stamps no Terms record. Each row also carries an [`actions` block](#actions) with
the rank and the account's state already applied, which is what a screen renders its buttons from.

`phone` is stored AES-256-GCM under `NODE_PII_ENCRYPTION_KEY`
(`@infrastructure/security/pii-encryption`) — `services/update.ts`'s `update` encrypts it on the one write
path, `presentAccount` and `presentUser` (`presenter.ts`) decrypt it on the way out, whether the source document was hydrated or
`search()`'s `.lean()` result. See
[Secrets at rest](../understand/defences/crypto-and-secrets.md#secrets-at-rest).

`website` is accepted only as an `http://` or `https://` address, on the staff edit and on the owner's
own (`/account`); an answer gives back what is stored.

Post-commit steps log and continue (`afterCommit`, `@infrastructure/runtime/after-commit`): once a
create or update has committed, a failed image hand-off is logged and the saved user answered, never
a 500 on a write that landed. Ending sessions is not such a step — it rides in the same transaction as the
session epoch.

## Conditional writes

The role door (`POST /users/{id}/assign-role`, `/revoke-role`) is not among the versioned writes in the [conditional writes](../understand/write-methods-conditional.md) table: a POST is a
state change with its own 409, not an overwrite, so two callers naming different roles both succeed
and the last write wins. It still moves the row's `editRevision`, so an edit holding an older tag is
refused.

A user edited only through its `role` changes the membership, not the user document, so the write calls `markModified('updatedAt')`: two admins on one tag cannot both change the role.

## Why its reads are not cached in Redis

The directory search and the item read of `users` answer something specific to the caller, so they never mount `setCache`: a shared Redis entry would not be an optimisation for them, only a store that must be proven private. The same holds for any read whose answer depends on who asks. See [Redis cache](../understand/redis-cache.md).

## What its barrel publishes and why

`users/index.ts` states the case in its header: `userRepository` and the model's runtime stay inside even so. A sibling goes through `userService`; `account`'s own steps sit behind `friends/account.ts` (`accountUserService`, everything `account` calls), which the barrel does not publish. A second lint policy refuses `account` the public `userService`, so a new `account`-only function can only be added to `accountUserService`.

Where a sibling has to change a record the barrel cannot hand over as a loaded document, the module names a narrower door for it: `users` serves `account` through `updateOwnProfile`, `scheduleOwnDeletion`, `restoreOwnAccount`, `eraseScheduledDeletion`, `softDeleteInactive`, `eraseInactive` and the steps of the unconfirmed-account job. `userService.toAccount` is `users/presenter.ts`'s `presentAccount`, reached this way by `account`.

The widest barrel in the repo is `users`' because it is one end of the repo's one shared-kernel relationship: `account` authenticates the record `users` administers, and the credentials stay on that record deliberately. See [what the user document carries](account-two-factor.md#what-the-user-document-carries).

## The shared kernel with `account`

The `account` and `users` pair is the "shared kernel" in Evans' original two-context sense: two modules that agree on one record's shape and change it together. See [the layers rulebook](../understand/layers.md).

## Its `locale` field

A user's `locale` is stored on the record, and a signup saves the language of the request that made it. See [i18n](../understand/i18n.md#language-tags).

## Repeating an action answers 409

`POST /users/{id}/activate` on an active account answers `USER_ALREADY_ACTIVE`; `deactivate` on a deactivated one, `USER_ALREADY_INACTIVE`. `POST /users/{id}/revoke-role` on an account with no staff role answers `USER_ROLE_NOT_ASSIGNED`; `POST …/assign-role` naming the role it holds already, `USER_ROLE_ALREADY_ASSIGNED`. Both write and audit nothing. See [Write methods: POST](../understand/write-methods-post.md).

## Its upload doors

A user create reads the upload by hand, and both `users` and the other modules that own an image reach the shared `enqueueIfImagePending` helper through their own `enqueueIfPending`. See [Image processing](../understand/image-processing.md).

## What soft delete means here

`Soft delete` is a destroyed account in `users`: the glossary keeps one section per module because the same word legitimately means different things in two of them. See [Strategic DDD](../understand/strategic-ddd.md).

## Actions

`User.actions` (required, on every `/users` read and write, list rows included) is one boolean per
endpoint, computed per request by `userActionsFor` (`services/actions.ts`): pure, with the two
lookups it needs (the caller's keys, who holds a staff role) made once per request or once per page.
The presenter only maps the finished block. `/account` serves a different schema, `Account`, which
has no `actions` and no review flag: a person's own record has no one to protect.

| Flag         | Endpoint                       | The caller needs | And the account must be |
| ------------ | ------------------------------ | ---------------- | ----------------------- |
| `update`     | `PUT` / `PATCH /users/{id}`    | `update:User`    | reachable (below)       |
| `assignRole` | `POST /users/{id}/assign-role` | `assign:Role`    | not soft-deleted        |
| `revokeRole` | `POST /users/{id}/revoke-role` | `assign:Role`    | holding a tenant role   |
| `delete`     | `DELETE /users/{id}`           | `delete:User`    | not soft-deleted        |
| `hardDelete` | `DELETE /users/{id}/hard`      | `delete:User`    | reachable               |
| `restore`    | `POST /users/{id}/restore`     | `delete:User`    | soft-deleted            |
| `activate`   | `POST /users/{id}/activate`    | `ban:User`       | deactivated             |
| `deactivate` | `POST /users/{id}/deactivate`  | `ban:User`       | active                  |

"Reachable" is `access`'s one pure rule, `mayChangeAccount`: an account that holds no staff role, or
the caller holds `assign:Role` (the caller's own account is judged like any other). The role door's
two flags are the grant alone, not this rule. The service's `canChangeAccount` asks the
same function after a lookup, so the flag and the refusal cannot disagree. `ban:User` is the key of
every ban-class move: deactivating is a ban today, and support keeps none of it.

```mermaid
flowchart LR
    REQ["GET /users"] --> L["one lookup per page:<br/>roles + staff holders"]
    L --> F["userActionsFor(row, holdsRole, tenantRole, caller)<br/><i>pure</i>"]
    M["access.mayChangeAccount<br/><i>pure</i>"] --> F
    F --> P["presentUser(row, role, actions)<br/><i>maps only</i>"]
    M --> C["canChangeAccount<br/>(a refusal, after a lookup)"]
```

## Activating and deactivating

`POST /users/{id}/deactivate` and `POST /users/{id}/activate` are the only way `active` changes
after creation (a create body may still set the initial value). Deactivating ends every session in
the same transaction (the [session epoch](./account-sessions.md#the-session-epoch) moves with it) and
announces `user.deactivated` in that transaction, so `account` purges the pending links when the
sessions died. A repeat is a conflict, not a second success: `409 USER_ALREADY_INACTIVE` /
`USER_ALREADY_ACTIVE` ([the rule](../understand/write-methods.md#repeating-an-action-409)). Audit: `admin.user.banned` / `admin.user.unbanned`.

A hard erasure also writes `user.erased` in its transaction; this module's own subscriber asks the
analytics provider to forget the id ([PostHog erasure](../understand/analytics.md#erasure-in-posthog)).

## The events it announces for `api-keys` {#events-for-api-keys}

Three more outbox events, each written in the transaction of the change it announces and carrying
only `{ userId }`. `api-keys` is their subscriber: a key keeps working when its owner changes, and
the people who manage keys are mailed to replace it ([who is told](./api-keys.md#who-is-told)).

| Event                     | Written by                                                              |
| ------------------------- | ----------------------------------------------------------------------- |
| `user.role_changed`       | a role granted or taken away (`writeRole`, with the account's stamp)    |
| `user.deletion_scheduled` | the owner's own deletion request (`scheduleOwnDeletion`, with the lock) |
| `user.removed`            | a soft delete: staff, the inactivity reaper or the unconfirmed lock     |

## The doors a sibling module may use {#the-doors-a-sibling-module-may-use}

A sibling reaches `users` through two objects, and the second is for one module only:

Full detail: [Sibling doors and erasure](./users-siblings-and-erasure.md#the-doors-a-sibling-module-may-use).

## The list row {#the-list-row}

`GET /users` and `POST /users/search` answer a `UserListItem`: identity, role, active, avatar, dates,
and `actions`. No phone, website or pending address: those are `GET /users/{id}`, the audited read. See
[a list row is a list item](../reference/responses.md#a-list-row-is-a-list-item).

## Soft delete vs. erasure {#soft-delete-vs-erasure}

`DELETE /users/:id` soft-deletes by default — `deletedAt` is stamped, the account's sessions are
revoked (the [session epoch](./account-sessions.md#the-session-epoch) moves in the same transaction, as it
does when the account is deactivated, so a restore or an activation never revives an old token), and a
repeated `DELETE` changes nothing. `POST /users/:id/restore` undoes it; the owner
signs in again. `?hardDelete=true` is the one that runs every module's `personalData.erase` hook (the cascade above) and
actually removes the row.

Full detail: [Sibling doors and erasure](./users-siblings-and-erasure.md#soft-delete-vs-erasure).

A user's hard delete is deliberately not an event. Each module declares a `personalData.erase` hook and `users` runs them all inside one transaction, so a failing eraser aborts the whole erasure instead of being logged and skipped. The inactivity job's `personalData.minimise` hooks are the same shape without the transaction: each is idempotent, and the account is stamped minimised only once every hook succeeded, so a failure is retried next night. See [Modules graph](../understand/modules-graph.md).

## Webhook events

Erasing or rectifying a person tells connected tools (GDPR Art. 19). Ids and field names only, never
a value, so the delivery log never holds a fresh copy of the person's data.

| Webhook        | `data`                  | Fires on                                                                                                                               | Does not fire on                                                                                                                                                                      |
| -------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user.erased`  | `{ userId }`            | admin hard delete, the purge after the grace, the inactivity and unconfirmed erases (same commit)                                      | the lock, the grace starting, a soft delete, a restore that wins the claim                                                                                                            |
| `user.updated` | `{ userId, changed[] }` | a username, phone, website or picture that really moved (admin or owner edit); an email-change confirmation and its undo (`['email']`) | a resent value, an email-change request not yet confirmed, locale or consent, the address book, a role change at the door. A phone is compared as plaintext, not as stored ciphertext |

`user.updated` is projected from the outbox event `user.profile_changed`, written in the save's own
transaction (`services/update.ts`, `services/credentials.ts`). A recipient that syncs customers
stores our `userId`, drops what it holds on `user.erased`, and refetches on `user.updated`. The
event catalogue and the delivery pipeline are [`webhooks`](./webhooks.md).

## What this module adds to the data export {#what-this-module-adds-to-the-data-export}

Two sections of `POST /account/export`: `profile` (the account page's view plus `purgeAt`) and
`signInMethods`. The second exists because a linked provider's own subject id is an online identifier (GDPR Art. 4(1)) and
part of what an access request answers (Art. 15), yet it sits behind `select: false` and so is not
in `profile`.

Full detail: [Sibling doors and erasure](./users-siblings-and-erasure.md#what-this-module-adds-to-the-data-export).

## A phone that cannot be read {#a-phone-that-cannot-be-read}

The phone is stored encrypted (`NODE_PII_ENCRYPTION_KEY`, bound to the account id), as are the 2FA secrets (under their own ring, `account`'s).
A value no ring key opens, because a key was dropped from the ring or a ciphertext was copied to
another row, is handled in two ways on purpose:

| Where                                          | What happens                                                                                                                                                   |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The account pages and the staff `/users` reads | The `phone` key is left out and the page works. Logged (account id, never the value), `users_phone_unreadable_total` moves, the active span records the error. |
| The data export's `profile` section            | The export fails, `account.export_failed` alerts staff. A copy given under Art. 15 is faithful or it is not given.                                             |

The alert is `UserPhoneUnreadable` (any increase in 15 minutes, warning). A profile edit that sends
no phone never reads the stored one. The fix is the ring: put the dropped key back, or run
[the key rotation](../operate/key-rotation.md#encryption-keys). A person who sends a new phone replaces
the unreadable one.

## Its contract test

The `/users` suite in `src/modules/users/tests/contract/` leans on two shapes:

- **Both sides of the role branch.** A by-id read is asserted for an unrestricted caller and for a scoped one. The suite exists because those two branches once returned _different shapes_ (the scoped path aggregated computed totals in, the unscoped path did a plain `findById` and didn't), and nothing before the contract layer crossed HTTP to notice. `authenticateAs('admin' | 'user')` covers those two; `authenticateAsRole('editor')` and friends drive any other preset role through the same HTTP surface.
- **The credential-leak guard, as an explicit assertion.** A hand-written `assertNoCredentials()` checks the serialized JSON for `password` and a password hash prefix, next to the automatic contract check. The explicit check states the intent; the contract check makes it general: `openapi.yaml`'s `User` schema declares `additionalProperties: false`, so _any_ undeclared field fails, not just the two named here.

How the contract layer works for every module: [Contract Testing](../build/contract-testing.md).

## Libraries

None. Passwords are hashed with argon2id from `node:crypto` (`users/password-hash.ts`, its cost in `users/rules.yaml`),
which `account` verifies against as well: no package to choose, keep patched or list on the
[Package Dependencies](../reference/package-dependencies.md) page.

## Its request model

`model.ts` `.extend()`s the generated bodies. `.extend()` replaces a field outright, so the model restates each bound; the request-contract walk ([Contract request data](../build/contract-request-data.md)) is what notices a bound that was dropped. Its spec-world seeder gives `/users/{id}` a real row, so fuzzed paths reach the handler.

## Its schemas in the export

`UserListItem` is the schema the export stub of `account` points at (`../users/openapi.yaml#/components/schemas/UserListItem`), and `User` / `UserActions` are the shared kernel's record ([Contract fragmentation: state](../build/contract-fragmentation-state.md)).

## Its idempotency exceptions

`POST /users/{id}/deactivate` is a state-guarded transition (a repeat answers 409), and `POST /users` is guarded by its unique email (Zalando 231). See [Idempotency: named exceptions](../understand/idempotency.md#named-exceptions).

## What mutating its model costs

`users/model.ts` is imported by nearly every test file, so its initial run loads most of the suite into one process: on a 4 GB runner 30 shards ran out of memory in 10–20 minutes, before any mutant ran ([Mutation testing sweeps](../build/mutation-testing-sweeps.md)). Mutating its schema reloads everything and runs all the tests, about 33 s per mutant ([Running mutation tests](../build/mutation-testing-running.md)). Measured on it with `--dryRunOnly` (205 related test files, 8 GB heap): out of memory without either fix, out of memory by file 27 (+420 MB a file) with collection only, finished and levelled off near 4.4 GB with both ([Mutation testing memory](../build/mutation-testing-memory.md)). Its `routes.ts` is a route table literal that runs at import time, so its mutants are covered and come back as 36 survivors ([Mutation testing ruler](../build/mutation-testing-ruler.md)).

## Its API-standard exceptions

| id                    | Standard says                                                                                                    | We do                                                                                                    | Why                                                                                                                                                                                                                         | Source                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `soft-delete-204`     | AIP-164: a soft delete returns the resource; a repeat is NOT_FOUND                                               | `DELETE /users/{id}` answers 204 with no body, and a repeat answers 204 again, changing nothing          | one delete shape, soft or hard (RFC 9110 §9.3.5); the client drops the row, `POST …/restore` is the undo. A repeat: RFC 9110 §13.1.1 allows a 2xx when the change was already applied to a representation that still exists | verified: https://google.aip.dev/164, https://github.com/solidusio/solidus (Solidus `discard` answers 204) |
| `deleted-filter-enum` | AIP-164: a list takes a boolean `show_deleted`, off by default, that adds the soft-deleted rows to the live ones | `GET /users` (and its `POST …/search` body) takes `deleted=exclude\|include\|only`, `exclude` by default | an admin needs three views, not two: live rows, soft-deleted rows alone (what a restore screen lists) and both. A boolean has no spelling for the middle one, and a second flag beside it could contradict the first        | verified: https://google.aip.dev/164                                                                       |

## Read next

- [Sibling doors and erasure](./users-siblings-and-erasure.md) — a deeper page of this module
- [Modules overview](./start.md) — the whole context map
- [`account`](./account.md) — the other service over this collection
- [Strategic DDD](../understand/strategic-ddd.md#_5-published-language-—-the-barrel) — why a wide barrel is a map edge, not a private detail
- [Security](../understand/security.md) — password hashing and the token shapes
- [Events & Logging](../understand/events-and-logging.md) — the domain-event bus

## Demo accounts

The demo profile's accounts, kept here because `users` owns the record. The shared [demo profile](../build/demo-profile.md) says how a scenario is built; who the seeded people are is this module's. How the database gets seeded locally is [run locally: the seeded database](../build/run-locally-seeding.md).

### The named accounts

Who they are, what they hold and the state they start in is `shared/scenarios/personas.generated.yaml`, merged
by `npm run regenerate` from `shared/scenarios/personas.root.yaml` and each module's `personas.yaml`; their
ids live in `scenarios/accounts.ts` — outside `src/` entirely, like every other scenario file, even
though `users` owns the record. Four of them are the owner and the ordinary customer, plus one per
tenant role worth trying on its own.

Their logins, roles and starting state (`admin`, `user`, `editor`, `moderator`) are entries of
`accounts` in `shared/scenarios/personas.generated.yaml`.

Several scenario files need a piece of them: `users` seeds the accounts, and `notes` seeds rows that
belong to a person. Reaching into `@modules/users` for that would buy a `src/`-crossing import
for what is otherwise pure data. Repeating the ids in each of those files is worse in the other
direction: a drift is a dangling reference nothing catches until a demo renders an empty page.

Note what is deliberately **not** shared: the account records. A sibling gets the handle it needs to
name a person without taking on the shape of a user.

::: warning Two things not to change
**The credentials must stay fixed.** A human reads them off a page and types them into a login form,
and the paired frontend's e2e reads them from the scenario description. Everything else about the
dataset can move; these are the part a person types. Each password is overridable —
`NODE_SEED_ADMIN_PASSWORD` for the owner, `NODE_SEED_USER_PASSWORD`, `NODE_SEED_EDITOR_PASSWORD`,
`NODE_SEED_MODERATOR_PASSWORD`, and one per persona and staff account (below).

Every staff login also carries an authenticator app (a staff role grants nothing without one), all
armed with the same `NODE_SEED_STAFF_TOTP_SECRET`. The login asks a code on top of the password; the
scenario description publishes the secret beside each staff login as `totpSecret`, so a journey
computes the code instead of keeping a copy.

**The password is stored plaintext on purpose.** `userSchema`'s pre-save hook hashes it on the way
in, so a hash written there would drift from that hook and lose its plaintext. It never reaches a
response — `password` is `select: false` and the user transform omits it — which is why
`scenarios/subjects.ts` and `@scenarios/accounts` state these credentials as literals rather than
reading them back off a serialized user.
:::

### The persona accounts

Five more customers, each in one state a journey starts from. They are written straight to the
collection (`scenarios/users.ts`), because reaching the state through the API needs a mail or a
code the seeder never reads. Each password is `NODE_SEED_<NAME>_PASSWORD`.

Their logins, roles and starting state (`unverified`, `twoFactor`, `pendingEmail`, `banned`,
`secondUser`) are entries of `accounts` in `shared/scenarios/personas.generated.yaml`.

The banned persona exists so `blank` carries one too.

### The staff accounts

Three more logins, each holding exactly one role. Two are tenant roles; the operator holds a
platform role only, with no tenant membership, so it holds none of a tenant's keys. Each password is
`NODE_SEED_<NAME>_PASSWORD`.

Their logins, roles and starting state (`manager`, `support`, `operator`) are entries of
`accounts` in `shared/scenarios/personas.generated.yaml`.

### Seed credentials are published, not copied

`NODE_SEED_ADMIN_PASSWORD` / `NODE_SEED_USER_PASSWORD` / `NODE_SEED_EDITOR_PASSWORD` /
`NODE_SEED_MODERATOR_PASSWORD` (and the persona and staff overrides, see
the two sections above) are resolved here and SERVED: the demo
profile's `GET /__test/scenario` answers with every seeded login, and the frontend's
`boilerplate-vue-frontend/tests/support/e2e/scenario.ts` reads them rather than keeping literals
of its own. Override a
password here and the paired suite follows on its next run, with nothing to edit on the other side.

A deployed backend mounts no `/__test/*`; only the `scenarios/` entries do. The live e2e entry
(`npm run e2e:live`) is one of them, so the frontend's `LIVE_RESET_COMMAND` asks it the same two
questions the demo is asked (`POST /__test/restore`, then `GET /__test/scenario`) and writes the
answer to `{describeTo}`. The antibot run keeps the old path: `scenario:apply --describe-to=<file>`
writes exactly what the route serves.

See [Demo profile](../build/demo-profile.md#how-a-scenario-is-built) and [Pairing and ports](../build/pairing-and-ports.md).
