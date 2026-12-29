---
type: concept
audience: [developer, architect]
---

# Data retention: accounts

Inactive accounts and self-deletion.

## Inactive accounts: minimise, don't delete

| Who                | What happens to an inactive account                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| Google, Microsoft  | the whole account deleted after about 2 years                                                    |
| Amazon, most shops | kept forever, order history included                                                             |
| WooCommerce        | inactive-account cleanup exists, off by default                                                  |
| CNIL               | fined Carrefour and Spartoo (2020), partly for keeping long-inactive customers' data with no end |

Deleting a real person's account is the controller's call, so full deletion of a **confirmed**
account is opt-in here (`NODE_INACTIVE_ACCOUNT_DAYS`, disabled by default — see
[`reap:inactive-accounts`](../reference/ops.md#scheduled-jobs)). An account whose address was never
confirmed ends by default
([never confirmed](#never-confirmed-locked-then-erased)). Keeping everything forever is
the CNIL risk. The middle road is to **minimise**: after a long silence, drop what serves no
purpose any more, and keep the login. That step is on by default.

| Dial                            | Default       | Past it                                             |
| ------------------------------- | ------------- | --------------------------------------------------- |
| `NODE_INACTIVE_MINIMISE_DAYS`   | 1095 days, on | the account is minimised (table below)              |
| `NODE_INACTIVE_ACCOUNT_DAYS`    | 0, disabled   | warned, then soft-, then hard-deleted               |
| `NODE_UNVERIFIED_REMINDER_DAYS` | 3,6, on       | never confirmed: a reminder mail on each day        |
| `NODE_UNVERIFIED_DELETE_DAYS`   | 7, on         | never confirmed: locked                             |
| `NODE_UNVERIFIED_ERASE_DAYS`    | 30, on        | never confirmed: erased this many days after a lock |

**Activity** is the latest signed-in session use (a login, a refresh, any request not marked
passive in `cookie` mode; `jwt` mode stamps it at login and refresh only). An API key's use is not
activity: a key acts as itself and is the key's own concern, and a personal token's use is not activity either: it never stamps its owner, so an account driven only through the keys it
created is warned, minimised or deleted on the normal schedule. The key keeps working, and the key managers
are mailed to replace it when its creator is removed or erased.
A staff restore counts as activity too: it clears the warning and starts the quiet period again.

| Data on an inactive account | Its purpose                  | On inactivity |
| --------------------------- | ---------------------------- | ------------- |
| login (email, password)     | letting the person come back | kept          |
| profile                     | the account's own content    | kept          |

A banned account is minimised like any other: minimising drops data and deletes nothing.

Each module says what it drops through its `personalData.minimise` hook, the twin of the erase
hook ([modules](./modules.md)). No warning mail: nothing goes that the customer cannot re-enter.
An account that comes back and goes quiet again is minimised again.

What this leaves forever: an email and a password hash, for an account nobody uses. Small, with a
clear purpose, and what Amazon does. A controller who wants more turns full deletion on.

## Never confirmed: locked, then erased

An account whose address nobody confirmed may belong to nobody, or to somebody who never asked for
it. It ends by itself, run hourly by
[`reap:unverified-accounts`](../reference/ops.md#scheduled-jobs). Days count from the sign-up, or
from the job's first run for an account that existed before it.

```mermaid
stateDiagram-v2
  [*] --> Unconfirmed: sign-up, or the first run on an older account
  Unconfirmed --> Unconfirmed: day 3 and day 6 · reminder mail with a new link
  Unconfirmed --> Confirmed: confirm link · corrected address · "Forgot password" finished
  Unconfirmed --> Locked: day 7 · sessions end
  Locked --> Confirmed: the same three ways
  Locked --> Unconfirmed: staff restore · a fresh week
  Locked --> Erased: 30 days after the lock
  Erased --> [*]
```

| Question                        | Answer                                                                                                                                                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who is never touched?           | a confirmed address; anyone with a staff role; a banned account; one already deleted by staff, its owner or the quiet-accounts job. Accounts staff or a sign-in provider made are confirmed when made      |
| What is the person told?        | the sign-up mail names both dates, each reminder repeats them, and the banner names the address and the lock date. No mail at the lock or at the erasure                                                   |
| What opens it again?            | the confirm link, a corrected address, or a finished "Forgot password". It opens only this lock, and the person signs in again                                                                             |
| Provider sign-in during a lock? | the same answer as before it (`account_unverified`: reset the password); it opens nothing by itself                                                                                                        |
| How long does a link work?      | until seven days past the erasure date, also after the lock                                                                                                                                                |
| What moves the date?            | a reminder leaves at least a day before the lock; a new address gives at least a day from the request; a ban, a deletion or a restore forgets the dates, and the account that comes back gets a fresh week |
| A job that stood still          | missed reminders become one mail, and a late lock moves the erasure by the same time                                                                                                                       |
| `NODE_UNVERIFIED_DELETE_DAYS=0` | switched off: the dates of open accounts are forgotten at the next run, and the banner stops naming one at once. An account already locked stays locked; its link and staff still open it                  |
| `NODE_UNVERIFIED_ERASE_DAYS=0`  | no lock to speak of: erased on day 7                                                                                                                                                                       |

A new address entered every day keeps putting the lock off. That is accepted: a limit would change
who is deleted, and when.

The [mail budget of one mailbox](./security-auth.md#mail-to-one-mailbox-—-the-victim-s-budget) applies to the reminder: when it is spent, the
next run tries again and the clock goes on. The reminder is marked sent before the mail is queued, so
it is never sent twice. If queueing fails, that reminder is lost and the older link is already dead;
the next reminder, or a resend from the banner, makes a new one.

A staff account reads it as any deleted account with a Restore button; the security history says who
locked it (`system.user.soft_deleted`, reason `unverified`).

## Self-deletion: a grace under one month

`DELETE /account` does not delete anything at once, and it does not wait for a click either. It
**locks** the account now and **erases** it later, at a date it states in the answer. The big players
do the same (Microsoft Graph keeps a deleted user restorable for 30 days, Google Workspace 20, Discord
about 14); a hijacked session or a mistake is undone before anything is lost.

| Question                       | Answer                                                                                                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How long has the shop to act?  | Art. 12(3): "without undue delay and in any event within one month of receipt"                                                                                   |
| How is a month counted?        | Reg. 1182/71, as the EDPB reads it (Guidelines 01/2022 v2, para 160): 5 March runs until 5 April (Ex. 32); 31 August until 30 September (Ex. 33)                 |
| Does the immediate lock count? | **No.** The lock is a restriction (Art. 4(3), Art. 18), not the erasure that was asked for. The `202` and the mail are the "information on action taken" at once |
| So what discharges Art. 17?    | Only the purge. `purgeAt` is capped at one calendar month, at 00:00 UTC of that date, so no time zone sees it pass late and the hourly job fits inside           |
| Why `min(N days, one month)`?  | 30 or 31 days overrun a month whenever February is in the window (31 January + 30 days is 2 March), so both bounds apply                                         |

The legal points on this page are [engineering notes](./data-protection.md#what-this-page-is-not): a legal expert must
confirm them.

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> Scheduled: DELETE /account (fresh re-login + 2FA) · 202 · sessions die · mail with restore link
  Scheduled --> Active: POST /account/restore (link) · sign in, then POST /account/login/restore · staff POST /users/{id}/restore
  Scheduled --> Erased: purge job, purgeAt ≤ now (hourly)
  Erased --> [*]
```

The grace is `NODE_ACCOUNT_DELETION_GRACE_DAYS` (30 by default, 1 to 31). `purgeAt` is **stored**, not
derived, so changing the knob never moves a date already promised (the AIP-164 `purge_time`).

| While the account is locked | What happens                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| sessions, refresh           | dead at once (the session epoch moves in the same transaction)                                                             |
| API keys                    | keep working; a ban during the wait suspends them, and the purge revokes them; otherwise the owner is cleared at the purge |
| personal tokens             | refused while locked; a restore brings them back; deleted at the purge                                                     |
| optional mails              | none (the note notice)                                                                                                     |
| password reset              | still works; it does not restore by itself                                                                                 |
| signup with the same email  | refused until the purge                                                                                                    |

Three ways back, all conditional on `purgeAt > now`: the mailed link, signing in (the answer is a
`DeletionPending` claim check, redeemed at `POST /account/login/restore`), and staff
(`POST /users/{id}/restore`, the same `delete:User` key as any restore, with a confirm in the admin).
The purge's first write is a claim on `purgeAt <= now`, so a restore and a purge can never both match.

**Third parties.** Every hard erasure, the purge included, also asks the PostHog provider (when it is
configured for erasure) to delete the person and its events:
[Erasure in PostHog](analytics.md#erasure-in-posthog).

**Backups.** A snapshot restore must replay the erasure ledger, or the purge erases an account the
person restored and an erased one comes back:
[Erasures after a restore](../operate/backups.md#erasures-after-a-restore).

## The previous email after a change

A confirmed change of a proved address keeps the old one in `previousEmail`, for one purpose: the
7-day undo link mailed to it, and the [reservation that protects that link](../modules/account-proof-and-export.md#undo-window).
Two dates go with it: `emailUndoUntil`, when the window ends, and `emailChangeRequestedAt`, the first
request of the run of links. When the window ends the purpose is over, so all three go.

- **Who clears them:** the nightly `reap:previous-emails` job, under its own lease. It also drops a
  change still waiting at that date, and a `previousEmail` that has no date.
- **Why that test:** `emailUndoUntil` is never earlier than the link's own end, so the clock is the one
  the user was told.
- **The undo itself** clears them at once; the sweep only covers the case nobody undid.
- **The data export** shows `previousEmail` while it is stored, whatever its date says.

The states are in [Proving an address](../modules/account.md#proving-an-address).

## Backups and erasure, once accounts exist

A backup is a copy of everything, kept for as long as the keep knobs say (24 hourly, 7 daily, 4 weekly,
6 monthly by default, so up to about six months). It therefore holds accounts that were erased _after_
the snapshot was taken.

| Question                                   | Answer                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Must an erasure reach the backups at once? | No. The ICO accepts that a backup keeps the data until it ages out, **if** it is "beyond use": nobody reads it to serve the subject. The duty to comply with erasure requests on restored systems is the EDPB's: its 2025 coordinated enforcement report (p. 20) asks controllers to keep track of erasure requests and re-apply them |
| What keeps it "beyond use"?                | Backups are encrypted (restic, client side), reachable only through the restore path, and never queried for live work                                                                                                                                                                                                                 |
| What is promised after a restore?          | **Every erasure since the snapshot is re-applied before the app opens.** An erased account does not come back to life, not even for the minutes between a restore and a manual fix                                                                                                                                                    |
| Where does the list come from?             | The **erasure ledger**: one row `{ userId, at, kind }` per erased, scheduled or cancelled account, written in the erasure's own transaction (an owner's schedule and cancel too; a staff cancel is eventual, through the outbox) and kept longer than the oldest backup (`NODE_ERASURE_LEDGER_RETENTION_DAYS`)                        |
| Who re-applies it, and how?                | A person, with `npm run tool -- ops:reapply-erasures --since <snapshot time>`, on the restored database with the app, workers and cron stopped. Never on its own, never from a schedule. It also deletes the held mail jobs that still name an erased address                                                                         |
| What does the ledger hold?                 | Ids and dates only: no email, ip or user agent. A deletion record carries no content data (SDM Baustein 60)                                                                                                                                                                                                                           |

```mermaid
flowchart LR
    Erase["erasure<br/><i>one transaction</i>"] --> Cascade["every module's<br/>erase hook"]
    Erase --> Ledger[("erasure ledger<br/>userId, at, kind")]
    Cascade --> Gone["account gone"]
    Restore["restore an old snapshot<br/><i>app, workers and cron stopped</i>"] --> Quarantine["quarantine:<br/>nothing reads it yet"]
    Ledger -. "newest copy: live DB<br/>or newest snapshot" .-> Quarantine
    Quarantine --> Reapply["ops:reapply-erasures<br/>--since snapshot"]
    Reapply --> Log["restoration log<br/><i>who, which snapshot, how many</i>"]
    Reapply --> Open["start the stack"]
```

The ledger is a layer of one design, not a rival of the standards: a deletion concept (this page,
ISO/IEC 27555), a ledger that outlives the backups, a quarantine restore (SDM Baustein 60, M60.S10:
erase again **immediately, before use**) and a restoration log (ISO/IEC 27701). The earlier
`auditlogs` and Loki sources are no ledger: a restore rolls the trail back, and log lines are no list to
replay (180 days each by default, the audit lines being the ones Loki keeps that long). So they are only
the fallback for a lost host together with a lost newest snapshot.

**Deletion locks.** The ledger also records `scheduled` (with the promised `purgeAt`, stored so a
changed grace setting cannot move it) and `canceled`. After a restore the latest event per account wins:
`erased` always erases again; otherwise `scheduled` locks the account at the stored date and `canceled`
clears the lock (even a passed one); cancel, then ask again, stays scheduled. So the purge job never erases
an account its owner kept, and an erasure asked for after the backup is not lost.

**What a repeat erasure keeps.** The original erasure date, in the ledger row's own `at` and expiry. No other clock starts from an erasure.

**Why not erase from the backups themselves.** restic repositories are immutable by design (and the
second machine is append-only on purpose): rewriting history to remove one person would remove the
property that makes the backup worth having. Ageing out is the standard. Crypto-shredding was
rejected too: it needs a separate key store and still leaves plaintext email, logs and uploads.

**What would change this:** the EDPB's promised backup guidance, if it requires purging inside
backups; the shop starting to hold Art. 9 data (SDM then asks for correction runs on the backups);
a deployment with a single backup copy (the newest snapshot is the ledger's off-host copy).

## Read next

- [data-retention](./data-retention.md): the hub this page belongs to.
