---
type: concept
audience: [developer]
---

# Proving an address, deletion and data export

The three account flows that outlive a request: proving an email address, scheduled deletion and the data export.

## Proving an address {#proving-an-address}

Two **kinds** of email verification share one mechanism, and the distinction is the whole design.
One proves the address an account **already has** — signup, and the explicit re-send. The other
proves the address a `POST /account/email-change` request has **asked for**. They are stored under different
`verificationtokens.type` values (`verify` and `email-change`), and neither can do the other's work: a signup
token that could swap in a `pendingEmail` would be an account takeover with an extra step.

A **proved** old address (`verifiedAt` set) gets a one-time **undo link** in its notice, valid for
7 days from the request and kept through a password change (which purges the pending reset,
verification and email-change links and the open sign-in challenges, not this one). Only the newest
request's link lives. While the change is
pending the undo cancels it; once the new address was confirmed it restores `previousEmail`, a field
written at the swap. While that link lives, [nobody can take it away](#undo-window). Either
way every session ends, and `api-keys` and `personal-tokens` revoke the keys and tokens the person
made: the owner is saying the change was not theirs. The sessions end in the restore's own
transaction, so the list of what was revoked is mailed to the restored address. A restore refused
with 409 still ends them, in a transaction of their own, and that list goes to the address the
account still holds. The link is the credential, so the route is public like the confirm one. The spend of
a confirm or undo link and the address write commit in one transaction
([Spending a link](./account-sessions.md#spending-a-link)): a 409 on the restore or the swap
leaves the link live, so it can be followed again once the address is free. The undo reads the
account inside that transaction and decides cancel-or-restore from that fresh copy, so a
confirmation racing it is restored, not skipped. The undo also takes back the ways in:
[what it takes away](#undo-reclaims).

A change never writes `user.email` directly. It parks the requested address in `pendingEmail`, so
the account keeps its current, proven address — and its `verified` flag, which describes that
proven address — until the new one is confirmed. The request parks the address and issues both links
in one transaction, under the request's session epoch
([credential writes](./account-sessions-cookie.md#credential-writes)), and mails them after the
commit: sessions that end meanwhile leave neither a pending address nor a live link.

The confirmation link carries the address it was mailed to and proves only that one: clicked while
another address is waiting, it answers `422`, changes nothing and is not spent.

### What the undo takes away {#undo-reclaims}

Whoever changed the address passed a fresh sign-in, so they may know the password, or have added a
way in of their own. All of this commits in the same transaction as the restore, also when the
change was already cancelled and nothing is left to restore (`services/email-change-undo.ts`):

| What                    | Rule                                                                                                                                                                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Password                | Removed, not replaced by a random one: with none, "Confirm it's you" mails a code instead.                                                                                                                                                                                   |
| Google and GitHub links | All disconnected, whenever they were connected. The owner connects theirs again from the profile.                                                                                                                                                                            |
| Authenticator app       | Removed only when the account had none before the first change request (`authenticatorEnabledAt >= emailChangeRequestedAt`; a replacement keeps the older date), with its backup codes. Never on a [staff account](./account-two-factor.md#staff-need-an-authenticator-app). |
| Wrong-code count        | Set back to zero, with its wait, when no app is left on: a count a thief ran up must not keep the owner out of emailed codes.                                                                                                                                                |
| Emailed codes           | Kept: they go to the restored address. The mail asks for new backup codes, since a thief may have been shown the old ones.                                                                                                                                                   |
| One-time links          | The pending ones are deleted and one password-reset link is made.                                                                                                                                                                                                            |

```mermaid
flowchart TB
    U["undo link followed"] --> T{"does the transaction commit?"}
    T -->|"no, a 409 among others"| F["sessions, keys, tokens and links end<br/><i>password, sign-ins and app stay, no mail</i>"]
    T -->|yes| D["address back · password removed<br/>providers disconnected · new app removed"]
    D --> M["mail: choose a new password<br/><i>to the restored address, urgent</i>"]
    M --> A["session rows and links deleted,<br/>then the audit rows"]

    classDef step fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef warn fill:#fee2e2,stroke:#dc2626,color:#111827;
    classDef done fill:#ccfbf1,stroke:#0f766e,color:#111827;
    class U,D,A step;
    class F warn;
    class M done;
```

The mail is `account.email-change-undone`: the link to choose a password (the reset link's own
lifetime; "Forgot password" gives another), then one line per thing taken away or left, among them
a scheduled deletion the owner can still cancel by signing in. The
[sign-in method](./account-oauth.md#connected-accounts) and two-factor notices are not sent beside
it. The audit trail gets `auth.email_change.undone`, one `auth.oauth.unlinked` per provider and, for
a removed app, `auth.two_factor.disabled`, each of the last two with `reason: 'email-change-undo'`. The mail leaves
first: with the link spent it is the only way in, so an audit row that cannot be written is logged
and the undo stands.

The mailed link can arrive dead when a confirmation or a password change committed a moment before:
its clean-up takes the link too. "Forgot password" sends another at once.

A "Forgot password" for the refused address, asked before the undo and issued after it, mails
nothing: the reset request reads the account again and issues its link in one transaction.

### While the undo link lives {#undo-window}

Two dates on the account say it, with no read of another collection: `emailUndoUntil`, the end of
the live link, and `emailChangeRequestedAt`, the first request of an unbroken run of links. An
unproved address gets no link and neither date.

- **Before the confirm** the change waits, and a second request is allowed. The waiting change ends
  with its link: a resent confirmation link lives `min(24 hours, emailUndoUntil - now)`, and past
  the date a resend does nothing and the same address can be asked for again.
- **After the confirm** the account is frozen: a change request answers `409 EMAIL_CHANGE_FROZEN`
  with the date. The old address is reserved for this account, so sign-up and `POST /users` answer
  `409`, a Google or GitHub sign-up answers `account_exists`, and another account's request answers
  `409 EMAIL_ALREADY_USED`. A change asked for before the reservation answers `409` at its confirm
  and keeps its link.
- **Past the date** all of it is open again, whether or not the nightly job has run.
- A change that was already waiting when the two dates were introduced has neither. Once it is
  confirmed, its undo answers `204` and restores nothing: the sessions end, the password and the
  provider links go, an authenticator app stays, and the reset link is mailed to the address the
  account holds then, the new one.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 50}}}%%
flowchart TB
    P["POST /account/email-change<br/><i>email: new@… · always a fresh session</i>"] --> C{"which address?"}
    C -->|"the current one"| O["409 EMAIL_ALREADY_CURRENT<br/><i>a pending change, if any, is untouched</i>"]
    C -->|"any other, undo window open"| Z["409 EMAIL_CHANGE_FROZEN<br/><i>says until when</i>"]
    C -->|"the pending one"| O2["409 EMAIL_CHANGE_ALREADY_PENDING<br/><i>nothing mailed</i>"]
    C -->|"taken by another account"| R["409 EMAIL_ALREADY_USED<br/><i>email, pendingEmail or reserved</i>"]
    C -->|"any other"| W["pendingEmail set<br/><i>replaces a pending one</i>"]
    W --> N["notice → OLD address<br/><i>proved: with the 7-day undo link</i>"]
    W --> V["verification link → NEW address<br/><i>email-change token · 24h at most once confirmed</i>"]
    V --> F["POST /account/email-change/confirm<br/><i>422 when another address is waiting than the link's</i>"]
    F --> S["pendingEmail → email<br/>verified = true<br/>sessions ended, waiting links purged"]
    N --> U["POST /account/email-change/undo<br/><i>cancels, or restores, ends every session, removes the password and mails a new link</i>"]
    D["DELETE /account/email-change"] --> X["pendingEmail cleared<br/><i>no mail, no token</i>"]
    Q["POST /account/email-change/resend"] --> V2["fresh link → NEW address only<br/><i>the old link dies · 60 s cooldown</i>"]

    classDef entry fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef warn fill:#fee2e2,stroke:#dc2626,color:#111827;
    classDef done fill:#ccfbf1,stroke:#0f766e,color:#111827;
    class P,F,D,Q,U entry;
    class R,N,O,O2,Z warn;
    class W,V,V2,S,X done;
```

The flow has three states, read from `pendingEmail`, `previousEmail`, `emailUndoUntil` and the
clock, never stored. Which event applies in which state is one table, `domain/email-change.ts`; an event that does not apply is a
no-op, not an error.

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> pending: request
    pending --> pending: request, resend
    pending --> changed: confirm
    pending --> idle: cancel, undo
    changed --> idle: undo, lapse
```

`lapse` is the end of the undo window. The nightly `reap:previous-emails` job then clears
`previousEmail`, both dates and a change still waiting. It also clears a `previousEmail` that has no
date. See
[the retention page](../understand/data-retention-accounts.md#the-previous-email-after-a-change).

Three things in the flow above are decisions rather than mechanics:

- **The notice goes to the old address when the change is _requested_, not when it completes.** A
  warning that arrives before a takeover is a warning; one that arrives after is a receipt. To a
  proved address it carries the undo link. To an unproved one it carries no link, only "Forgot
  password", since a link there could hand the account to whoever holds a mistyped address.
- **The email has its own door, not a field of the profile.** `POST /account/email-change {email}`
  sits behind an unconditional step-up (`sensitive`, plus an `otp` proof when a second factor is
  armed), where the profile edit (`PUT`/`PATCH /account`) asks for nothing and carries no `email`.
  The change has mails, a guard and a pacing of its own, so it is an action
  ([write-methods](../understand/write-methods.md#action-or-field)), and no guard has to read a body to
  know whether to step in. It is a POST because it creates the pending change.
- **Cancelling is its own explicit action, not a side effect of re-typing the current address.**
  Asking for the current address is a `409 EMAIL_ALREADY_CURRENT`, so a retried request can never
  drop a pending change. `DELETE /account/email-change` is the only thing that cancels one.
- **Resending is its own action too, and it mails the new address only.** Asking for the pending
  address again is a `409 EMAIL_CHANGE_ALREADY_PENDING` (a double-submitted request must not mail
  twice), so `POST /account/email-change/resend` is the explicit way to ask for the link again. A
  different address while one is pending replaces it, revokes the earlier link and mails both again.
  The old address was told once, when the change was requested; telling it on every resend would
  read like a takeover alert. It uses `POST /account/email-verification/resend`'s cooldown and mailbox budget and
  answers `200 { resendAfter }` like it, so the button counts down from the server's number; when
  nothing is pending it mails nothing and answers `resendAfter` 0.
- **A new change request is paced, and so is a reset request.** A genuine change to a different
  address (one that is neither the current nor the already-pending address) is held to one a
  minute per account, answering `429 EMAIL_CHANGE_TOO_SOON` with `details.retryAfter`, like the
  resend button. The caller is signed in, so the answer can be honest. A password-reset request is
  paced the same way but SILENTLY: inside the minute it answers the same `204` and sends nothing,
  because a `429` would tell a stranger which addresses have an account. Both also spend the
  recipient's mailbox budget ([security](../understand/security-auth.md#mail-to-one-mailbox-—-the-victim-s-budget)),
  which a refused request does not.
- **A display name is printed only to a mailbox that has proven itself.** `username` is free text
  (up to 50 characters, no charset rule: one would refuse real names). A mail to an address nobody
  has verified — a signup for a stranger's address, a pending new address — would put text of the
  caller's choosing in a stranger's inbox, from the shop's own domain. So the greeting carries the
  name only when the mail goes to the account's own VERIFIED address (`greetableName`), and a plain
  "Hello!" otherwise; every template that greets goes through the same `greetingFor`. The notice to
  the OLD address of an email change keeps the name, since that mailbox is the verified one.
- **Confirming ends every session and purges the waiting links a password change ends** (reset,
  verification, email change, sign-in challenges): a reset link already mailed to the old address
  dies with it, and the undo link stays. An email change is the stronger takeover
  primitive of the two, and this is the same treatment a changed password already gets.
- **A signed-in password change mails a notice; a reset keeps its own confirmation.** Someone
  holding a stolen session and the current password can change it silently otherwise
  (`account.password-changed`; NIST SP 800-63B-4 §4.6, ASVS 5.0 6.3.7). It says what happened and
  to use "Forgot password" if it was not the owner: a reset signs every device out and revokes the
  API keys. No link, no timestamp. It is queued after the change and never fails it. The
  reset confirmation says the same ("reset it again and contact us").
- **Security notices name the support address.** The password, second-factor, sign-in-method and
  email-change notices end with a footer that names `NODE_SUPPORT_EMAIL` (required, read from the
  mail slice, which infrastructure owns, so the core can read it).

Collision is checked twice, because the two checks catch different things. At **request time**,
the requested address is compared against every account's `email` _and_ `pendingEmail`. At **swap
time**, the `users_email` and `users_pending_email` unique indexes catch whatever changed between
the two: up to 24 hours (`NODE_EMAIL_VERIFY_TTL_MS`) for a confirmed account, up to seven days past
the planned erasure for one never confirmed. The third check is the [reservation](#undo-window), a
`previousEmail` inside its window, read at both times through the `users_previous_email` index.

### How long each link and challenge lives

| What                                               | Lives                                                                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| the new address's confirmation link                | 24 hours, or until the undo link ends if that is sooner                                                                                       |
| either link while the account is not yet confirmed | until seven days past the [planned erasure](../understand/data-retention-accounts.md#never-confirmed-locked-then-erased), also after the lock |
| the old address's undo link                        | 7 days                                                                                                                                        |
| the account restore link                           | until `purgeAt` (`account-deletion.ts`)                                                                                                       |
| a login's two-factor challenge                     | 5 minutes, 10 when a delivered factor (email) is armed, since the code must cross a mail queue (`two-factor-challenge.ts`)                    |

## Scheduled deletion {#scheduled-deletion}

`DELETE /account` (a critically fresh session, and a second-factor proof when one is armed) locks the
account, ends its sessions (revocation cause `deletion-scheduled`), mails a restore link and answers
`202 {requestedAt, purgeAt}`. `purgeAt` is `min(requestedAt + NODE_ACCOUNT_DELETION_GRACE_DAYS,
one calendar month later)`: the reasoning, the GDPR clock and the table of what a locked account
loses are in [the retention page](../understand/data-retention-accounts.md#self-deletion-a-grace-under-one-month).
The mail names the date, the time and UTC (`purgeAt` is usually not midnight); the screens print the reader's own time with its zone.

| Way back        | Route                                        | Proof                                                               |
| --------------- | -------------------------------------------- | ------------------------------------------------------------------- |
| the mailed link | `POST /account/restore {token}`              | the `account-restore` token; it does not sign anyone in             |
| signing in      | `POST /account/login`, then `/login/restore` | password (and second factor), then a `deletion-restore` claim check |
| staff           | `POST /users/{id}/restore`                   | `delete:User`; `account` hears `user.deletion_canceled`             |

The purge is `reap:scheduled-deletions` (hourly, leased). Per due account it copies the address and
name, runs `eraseScheduledDeletion` (the whole erase cascade), then mails the goodbye and records
`auth.account_delete.completed`. Audit: `.scheduled`, `.canceled` (`metadata.via` is `link`,
`sign-in` or `staff`), `.completed`. Metric `auth_account_delete_total{status}`; analytics
`account_deletion_scheduled` and `account_restored` (the purge fires nothing; `account_restored`
follows the account's stored answer, since a restore carries no session).

## Data export {#data-export}

> **In a test:** an export is built in the background and written to the file sandbox, so a test that requests one waits for the build before sweeping: `afterEach(() => settleInlineExports().then(emptyFileSandbox))` (`account/tests/contract/api.contract.test.ts`).

"Give me my data" (GDPR Art. 15 and 20) is a job, not a request. Building the answer reads every
module's section of the account, and doing that inside the HTTP request held all of them in one
object, per call, for as long as the slowest took. So asking only records a row and queues a
build; a **link** is mailed when the file is ready, never the data. Google Takeout, GitHub and
Facebook all do the same.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 50}}}%%
flowchart LR
    A["POST /account/export<br/><i>fresh session</i>"] --> R["row: building<br/><i>one per account</i>"]
    R --> Q{"broker?"}
    Q -->|yes| W["worker.account.export"]
    Q -->|no| I["inline, after the 202"]
    W --> B["build<br/><i>one section at a time</i>"]
    I --> B
    B --> F["file in the private store"]
    F --> M["mail: a link"]
    M --> D["GET /account/export/file<br/><i>owner · fresh session</i>"]
    A -. "poll" .-> S["GET /account/export<br/><i>status · session</i>"]
    R -.-> S
    B -. "throws" .-> X["row: failed<br/><i>logged, counted, a notice mailed</i>"]

    classDef entry fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef warn fill:#fee2e2,stroke:#dc2626,color:#111827;
    classDef done fill:#ccfbf1,stroke:#0f766e,color:#111827;
    class A,D,S entry;
    class X warn;
    class R,W,I,B,F,M done;
```

The `profile` section is the account page's view plus `purgeAt` and, while it is stored,
`previousEmail` (`AccountExportProfile`). One
stored phone that cannot be decrypted fails the whole build on purpose, where the account pages
leave it out ([why](./users.md#a-phone-that-cannot-be-read)): the copy a person is owed under Art. 15
is faithful or it is not delivered.

A failed build announces `account.export_failed` in the same write that marks the row, and a ready one
`account.export_ready`; tasks opens a task for the first (the person is
still owed the file within a month, GDPR Art. 12(3)) and closes it on the next ready export.

Why the export lives in `account` and not in a `privacy` module: GDPR export, erasure and
minimising are three jobs with three homes. Each module declares its own `personalData` section
(`collect`, `erase`, `minimise`), so who holds what is already one registry in the kernel. Erasure
and minimising stay in [`users`](./users.md), because they act on the User row inside one
transaction. The export stays beside the account it serves, as in Discourse, Mastodon and Spatie's
personal-data package, and it leans on this module's mailer, mail budget, audit actions and queue. A
separate module would need an import cycle with `users`, or a new URL, and would change no behaviour.

Decisions rather than mechanics:

- **One live export per account.** Asking while one is `building` returns that one (and starts no
  second build). Asking after one is `ready` or `failed` _replaces_ it: the old file and row are
  deleted first. The unique index on `userId` settles two simultaneous requests: one wins, the other
  gets the winner back. A `building` row older than 30 minutes counts as lost with its process and is
  replaced too.
- **A new export costs one mail.** Starting one is charged to the per-mailbox mail
  budget, because it ends in a mailed link. A spent budget answers `429` before the old export is deleted,
  so a ready file stays downloadable; asking while one is `building` is not charged.
- **The queue message names an account, not a mailbox.** The worker reads the account's address
  from the account itself, both for the mail and for the sections that match by address. A message
  that could carry its own address would let whoever can publish to the queue send one person's
  data to another's inbox. An account erased since the request fails the row and mails nobody.
- **Peak memory is one section.** The worker collects the sections one at a time and appends each to
  the file as it arrives, so the largest section is the ceiling, not the sum. The audit section reads
  by cursor on the `{ actorUserId, timestamp }` index: no count and no skip per page, which would make
  reading a long trail cost work quadratic in its length.
- **The job carries the subject the request saw**, including whether the address had been proven. A
  section that matches by address (`tasks`) answers only for a proven one, so the file says what
  the caller was entitled to when they asked, not what became true later.
- **A failed build is a state.** The worker logs the error, marks the row `failed`, counts it in
  `account_export_failed_total` and mails the requester a short notice (`account.export-failed`: no
  link, "ask again from your profile"), so nobody waits for a link that never comes. The notice is
  skipped when the account is gone, and a mail that cannot be queued is logged: the row stays `failed`.
  Asking again replaces it. Two runs of one job (a broker redelivery) are safe: only a row
  still `building` is built, and only the run that settles it mails the link.
- **The status is its own read.** `GET /account/export` answers `building`, `ready` or `failed`
  with `createdAt`, and `expiresAt` once `ready`, for a session that need not be fresh: it holds
  dates and a state, no personal data. `404` only when there is no export; one past its retention
  and not yet swept counts as none. A `building` row past 30 minutes reads as `failed`. The `202`
  of the request carries `Location: /account/export`, so a client can poll what it was told.
- **The download asks for a fresh session, like the request.** The mailed link opens a frontend page
  that reads the status, then calls `GET /account/export/file`; a forwarded mail hands nobody the
  file. A row that is not yours, not `ready`, past its retention, or `ready` with its file missing
  from the store are the same `404`: the file honestly does not exist.
- **Kept `NODE_ACCOUNT_EXPORT_TTL_DAYS` days (7), then gone.** The nightly `reap:account-exports`
  deletes file and row, and sweeps files no row points at by age. A hard account delete (and so
  `reap:inactive-accounts`) deletes the export with the rest of the account: the row inside the
  erasure's transaction, the file after its commit, because a file cannot roll back.
- **Plaintext on disk, on purpose.** The file sits unencrypted in `NODE_ACCOUNT_EXPORT_STORE_PATH`,
  like the Mongo data files: private (never under the public directory), regenerable (not backed up),
  at-rest protection is the host's. See
  [crypto and secrets](../understand/defences/crypto-and-secrets.md#secrets-at-rest).
- **Audited at both ends.** `auth.data_export.requested` when it is asked for, and
  `auth.data_export.downloaded` when the data actually leaves.

## Read next

- [account](./account.md) — the module's own page
