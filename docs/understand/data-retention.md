---
type: concept
audience: [developer, architect]
---

# Data Retention

The [processing register](./data-protection.md#processing-register-art-30) lists every retention
window. This page says **why** each window is as long as it is, and what the industry does.

Not legal advice — the same caveat as [Data Protection](./data-protection.md#what-this-page-is-not).

**This page is the deletion concept** (ISO/IEC 27555, which replaced DIN 66398 in 2025): one rule
per kind of data, each with its period, its trigger and its legal basis. The per-purpose clocks
below are the rules; [Backups and erasure](#backups-and-erasure) is how the concept survives a
restore.

## The rule: one clock per purpose

| GDPR article          | Says                                                               | Here it means                   |
| --------------------- | ------------------------------------------------------------------ | ------------------------------- |
| Art. 5(1)(c)          | collect only what the purpose needs                                | shrink what is stored           |
| Art. 5(1)(e)          | keep it only as long as the purpose needs it                       | every piece of data gets an end |
| Art. 17(3)(b) and (e) | a legal obligation or a legal claim can outlive an erasure request | the audit trail                 |

- Both duties apply at once. Collecting less never removes the need for an end date.
- Retention is judged **per piece of data**, not per account. An account can live on while one of
  its fields has run out of purpose.

## Three tiers

The model CNIL (the French supervisory authority) describes for customer data, and the one this
repo follows:

```mermaid
flowchart LR
    Active["Active<br/><i>the relationship is alive:<br/>everything usable</i>"]
    Archive["Restricted archive<br/><i>only what a law or a claim needs,<br/>personal fields scrubbed</i>"]
    Gone["Deleted or anonymous"]

    Active -->|"account erased, or inactive"| Archive
    Archive -->|"legal period over"| Gone

    classDef step fill:#dbeafe,stroke:#2563eb,color:#111827;
    class Active,Archive,Gone step;
```

## Inactive accounts: minimise, don't delete

Full detail: [Inactive accounts: minimise, don't delete](./data-retention-accounts.md#inactive-accounts-minimise-don-t-delete).

## Self-deletion: a grace under one month

`DELETE /account` does not delete anything at once, and it does not wait for a click either. It
**locks** the account now and **erases** it later, at a date it states in the answer. The big players
do the same (Microsoft Graph keeps a deleted user restorable for 30 days, Google Workspace 20, Discord
about 14); a hijacked session or a mistake is undone before anything is lost.

Full detail: [Self-deletion: a grace under one month](./data-retention-accounts.md#self-deletion-a-grace-under-one-month).

## The previous email after a change

A confirmed email change keeps the old address in `previousEmail`, for one purpose: the 7-day undo
link mailed to that old address. When the link lapses the purpose is over, so the address goes.

- **Who clears it:** the nightly `reap:previous-emails` job, under its own lease.
  It unsets `previousEmail` on every account that holds one and has no live undo token.
- **Why that test:** the link's own expiry is the window, so the clock is the one the user was told.
  A link that was spent or revoked ends the window early, and the same test catches that too.
- **The undo itself** still clears it at once; the sweep only covers the case nobody undid.

The states are in [Proving an address](../modules/account.md#proving-an-address).

## Backups and erasure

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
    Restore["restore an old snapshot<br/><i>app and cron stopped</i>"] --> Quarantine["quarantine:<br/>nothing reads it yet"]
    Ledger -. "newest copy: live DB<br/>or newest snapshot" .-> Quarantine
    Quarantine --> Reapply["ops:reapply-erasures<br/>--since snapshot"]
    Reapply --> Log["restoration log<br/><i>who, which snapshot, how many</i>"]
    Reapply --> Open["start the stack"]
```

The ledger is a layer of one design, not a rival of the standards: a deletion concept (this page,
ISO/IEC 27555), a ledger that outlives the backups, a quarantine restore (SDM Baustein 60, M60.S10:
erase again **immediately, before use**) and a restoration log (ISO/IEC 27701). The earlier
`auditlogs` and Loki sources are no longer-lived than the backups (180 days and 7 by default), which is why
they are only the fallback for a lost host together with a lost newest snapshot.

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

- [Data Protection](./data-protection.md): what is processed, and on what basis.
- [Data retention: accounts](./data-retention-accounts.md)
