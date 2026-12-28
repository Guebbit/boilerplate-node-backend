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

## Backups and erasure

A backup is a copy of everything, kept for as long as the keep knobs say (24 hourly, 7 daily, 4 weekly,
6 monthly by default, so up to about six months). It therefore holds whatever was erased _after_
the snapshot was taken.

The ICO accepts that a backup keeps the data until it ages out, **if** it is "beyond use": nobody reads it to serve the subject. The duty to comply with erasure requests on restored systems is the EDPB's: its 2025 coordinated enforcement report (p. 20) asks controllers to keep track of erasure requests and re-apply them after a restore. A build whose modules erase no person's data keeps no ledger of erasures and has nothing to re-apply but the owner's own list of [requests](../operate/requests-without-an-account.md); one whose modules do erase keeps a ledger that outlives the oldest backup, and re-applies it before the app opens.

**Why not erase from the backups themselves.** restic repositories are immutable by design (and the
second machine is append-only on purpose): rewriting history to remove one person would remove the
property that makes the backup worth having. Ageing out is the standard. Crypto-shredding was
rejected too: it needs a separate key store and still leaves plaintext email, logs and uploads.

**What would change this:** the EDPB's promised backup guidance, if it requires purging inside
backups.

## Read next

- [Data Protection](./data-protection.md): what is processed, and on what basis.
