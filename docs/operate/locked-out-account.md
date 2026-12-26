---
type: task
audience: [operator]
---

# Free an account locked out of its second factor

A person lost their authenticator app AND their backup codes. Or the running total switched their
factors off until a backup code works or an email undo leaves no app on, and neither will happen.
The app has no path for this on purpose: no self-service reset,
no staff route. This page is the hand procedure: **prove who they are, wait, then edit the
database**. It is a technician's page; there is no command to run for it
([why](../understand/security-two-factor.md#the-controls-and-which-attack-each-one-answers)).

## Before you start

- A shell on the database, as in [After the first deploy](../modules/access.md#the-first-administrator).
- The account's id: `db.users.findOne({ email: "<their email>" })._id`.

## The order

```mermaid
flowchart LR
    P["1 · prove who"] --> A["2 · read the audit trail"]
    A --> N["3 · mail the notice"]
    N --> W["4 · wait 24 hours"]
    W --> R["5 · password reset"]
    R --> E["6 · the edit"]

    classDef step fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef warn fill:#fee2e2,stroke:#dc2626,color:#111827;
    class P,A,N,W,R step;
    class E warn;
```

| Step | What you do                                                                                                                                                                                                                                        |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | **Prove who**, [below](#prove-who). In doubt: refuse.                                                                                                                                                                                              |
| 2    | **Read the account's audit events** (`auth.two_factor.*`, `auth.email_change.*`, `auth.oauth.*`). A recent email change, a new provider link or a removed factor means someone else may already hold the account: stop and treat it as a takeover. |
| 3    | **Mail the person** at the account's address that a recovery was asked for. NIST SP 800-63B says recovery shall notify. The app sends no mail for this: you write it by hand.                                                                      |
| 4    | **Wait 24 hours.** Our own rule, no standard sets it: the real owner has a day to answer the notice.                                                                                                                                               |
| 5    | **Password reset.** The person uses "forgot password" like anyone; a reset never clears a factor.                                                                                                                                                  |
| 6    | **The edit**, at once, below.                                                                                                                                                                                                                      |

**A takeover by an email change** (step 2 found one). Try these before any edit:

1. The undo link in the old inbox is not used yet (7 days from the request): the owner uses it
   first. It [takes back most of it](../modules/account-proof-and-export.md#undo-reclaims), and you
   stop here unless the next point applies.
2. Still asked for a code they never set up: find when the app came, `auth.two_factor.enrolled`
   beside `auth.email_change.requested` in the audit trail. An app armed before the request stays
   after an undo, and so does any app on a staff account. After an undo a customer asked for an
   app's code has no old password, so [step 1](#prove-who) refuses them for 180 days; only a staff
   member goes on. Emailed codes stopped at 100 wrong tries need no technician after an undo that
   leaves no app on: it clears the count.

## Prove who {#prove-who}

Do all of this BEFORE step 5: the reset in that step would itself count against the person. Paste
the whole block of each query, in the same shell: its first line sets the account's id. Typed line by
line, the second one fails at `.find`, and that error is not "no fresh row".

**A customer needs both** of these:

1. They read back a code you mail to the account's address.
2. The old password. It counts only when this finds nothing:

```js
const id = ObjectId('<the account id>');
db.auditlogs.find(
    {
        actorUserId: '<the account id>', // a string here
        outcome: 'success',
        action: { $in: ['auth.password_reset.completed', 'auth.email_change.undone'] },
        timestamp: { $gte: new Date(Date.now() - 180 * 86400000) }
    },
    { action: 1, timestamp: 1 }
);
```

One row, a finished "Forgot password" or a "this wasn't me" click: **refuse**. The FIRST password of
an account staff made is written by the same link and leaves the same row, so for 180 days after
choosing it that person is refused too.

**Never ask for the password.** They type it on the sign-in page, then you run at once:

```js
const id = ObjectId('<the account id>');
db.verificationtokens
    .find({ userId: id, type: 'mfa-challenge' }, { amr: 1, sentAt: 1 })
    .sort({ sentAt: -1 })
    .limit(1);
```

`amr: ["pwd"]` with a `sentAt` of this moment: it was right. No fresh row: **refuse**.
`amr: ["google"]` or `["github"]` is a provider sign-in and does not count. The row lives 5 minutes,
10 with emailed codes on.

Then run the first query **again**: a row now means the password was reset while you waited:
**refuse**.

Rehearsed on 2026-12-26: both queries as written here, in `mongosh` on `mongo:9.0.8` (the stack's own
image), against the demo server's seeded two-factor account. The right password left one
`mfa-challenge` row with `amr: ['pwd']` and a wrong one left none. The audit query found nothing until
a "Forgot password" was finished, then that row. Also run in a thief's order: the audit query empty, a
reset, a sign-in with the new password (a fresh `amr: ['pwd']` row), the audit query again with the
reset's row. The email undo and a provider sign-in were not run.

- **These never count:** a second mail, a Google or GitHub sign-in, a device still signed in, a
  personal token, a photo of a document, answers about orders or addresses, "I never set up that
  app".
- **Everyone else is refused**, also a Google-only customer: they open a new account with another
  address; the old one keeps its address. A lost mailbox stays a refusal.
- **Staff:** in person or on a call, and they enrol again during the call. On a call, somebody here
  must recognise them.
- **Limits:** the trail reaches back `NODE_AUDIT_RETENTION_DAYS` (180 by default; a lower value sees
  less), and a reset's row can, rarely, be missing.

## The edit

```bash
docker compose --env-file "clients/<name>/.env" -f compose.yaml -f compose.production.yaml \
  exec database mongosh --tls --tlsCAFile /keyfile-dir/mongo-ca.crt \
  -u "$MONGO_ROOT_USER" -p --authenticationDatabase admin "<MONGO_DB>" --eval '
    const id = ObjectId("<the account id>");
    db.users.updateOne({ _id: id }, {
      $unset: {
        twoFactorEnabledAt: "", authenticatorEnabledAt: "", twoFactorBackupCodeSalt: "",
        pendingAuthenticator: "", mfaLockedUntil: ""
      },
      $set: {
        twoFactorMethods: [], twoFactorBackupCodes: [],
        mfaFailures: 0, mfaTotalFailures: 0, tokensValidAfter: new Date()
      }
    });
    db.sessions.deleteMany({ userId: id });
  '
```

Rehearsed on 2026-12-05: the `--eval` body of this statement (not the `docker compose exec … mongosh` wrapper around it), against `mongo:9.0.8` (the stack's own image): on a seeded locked account the factors, backup codes, flags, lock and both counters cleared, `password` and `email` stayed, `tokensValidAfter` was set, the account's sessions went and another account's were untouched.

What each part does:

| Field                                               | Why                                                                                                                         |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `twoFactorEnabledAt`, `authenticatorEnabledAt`      | **Unset, never `$set` to null:** a null still lends staff powers. A staff account is a plain account again until it enrols. |
| `twoFactorMethods`, `twoFactorBackupCodes`, salt    | The factors and the backup codes. The person signs in with the password alone and enrols again.                             |
| `pendingAuthenticator`                              | A replace waiting to arm: it must not survive.                                                                              |
| `mfaFailures`, `mfaLockedUntil`, `mfaTotalFailures` | The window count, the lock and the running total.                                                                           |
| `tokensValidAfter`                                  | Every token issued before now stops working, access and refresh.                                                            |
| `db.sessions.deleteMany`                            | The person's sessions, so none outlives the edit.                                                                           |

Then, by hand. In these commands `id` is the `const id = ObjectId("<the account id>")` set at the top of the edit; in a fresh shell, write that line first.

- **Linked providers:** read `oauthAccounts` on the account. One the person does not recognise is
  removed: `db.users.updateOne({ _id: id }, { $pull: { oauthAccounts: { provider: "<name>" } } })`.
- **API keys:** `createdByUserId` is the id as a **string**, not an ObjectId:
  `db.apikeys.find({ createdByUserId: "<the account id>" })`. One the person does not recognise gets
  `revokedAt: new Date()`.
- **Personal tokens:** `userId` is the id as a **string** too:
  `db.personaltokens.find({ userId: "<the account id>" })`. One the person does not recognise gets
  `revokedAt: new Date()`, the same as a key.

## The light branch

Only the running total stopped the factors and the person still has their app (the status read
carries `factorsOff: true`): after [the same proof](#prove-who), clear the total alone, nothing else:

```js
db.users.updateOne({ _id: id }, { $set: { mfaTotalFailures: 0 } });
```

## Read next

- [Two-factor, how it works](../modules/account-two-factor.md): the lock, the running total and the backup codes.
- [Security: two-factor](../understand/security-two-factor.md#the-controls-and-which-attack-each-one-answers): why no app path exists.
