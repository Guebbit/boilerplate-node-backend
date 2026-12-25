---
type: task
audience: [operator]
---

# Free an account locked out of its second factor

A person lost their authenticator app AND their backup codes, or the running total stopped their
factors and no backup code is left. The app has no path for this on purpose: no self-service reset,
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

| Step | What you do                                                                                                                                                                                                                                                                                           |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | **Prove who.** A customer: they read a code you mail to the address on the account, AND know the old password. A staff account: in person or on a call, and they enrol again during the call. The mailbox is lost: **refuse**. A helpdesk reset is the known attack route, so this step is the guard. |
| 2    | **Read the account's audit events** (`auth.two_factor.*`, `auth.email_change.*`, `auth.oauth.*`). A recent email change, a new provider link or a removed factor means someone else may already hold the account: stop and treat it as a takeover.                                                    |
| 3    | **Mail the person** at the account's address that a recovery was asked for. NIST SP 800-63B says recovery shall notify. The app sends no mail for this: you write it by hand.                                                                                                                         |
| 4    | **Wait 24 hours.** Our own rule, no standard sets it: the real owner has a day to answer the notice.                                                                                                                                                                                                  |
| 5    | **Password reset.** The person uses "forgot password" like anyone; a reset never clears a factor.                                                                                                                                                                                                     |
| 6    | **The edit**, at once, below.                                                                                                                                                                                                                                                                         |

**A takeover by an email change** (step 2 found one). Try these before any edit:

1. The undo link in the old inbox is not used yet (7 days from the request): the owner uses it
   first. It [takes back most of it](../modules/account-proof-and-export.md#undo-reclaims), and you
   stop here unless the next point applies.
2. Still asked for a code they never set up: find when the app came, `auth.two_factor.enrolled`
   beside `auth.email_change.requested` in the audit trail. An app armed before the request stays
   after an undo, and so does any app on a staff account.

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
carries `factorsOff: true`): after the same proof, clear the total alone, nothing else:

```js
db.users.updateOne({ _id: id }, { $set: { mfaTotalFailures: 0 } });
```

## Read next

- [Two-factor, how it works](../modules/account-two-factor.md): the lock, the running total and the backup codes.
- [Security: two-factor](../understand/security-two-factor.md#the-controls-and-which-attack-each-one-answers): why no app path exists.
