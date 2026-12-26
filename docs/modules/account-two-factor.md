---
type: concept
audience: [developer]
---

# Two-factor authentication

The second factor's **structure** — the registry, the state machine, and what a user document
carries. [Security](../understand/security-two-factor.md#two-factor-authentication) covers the same subsystem from
the attacker's side: the crypto at rest, the controls, and what is honestly not covered.

::: tip At a glance
**The shape** — `registry.ts` declares the port, `methods/*.ts` implement it one channel per file,
`totp.ts` / `delivered-codes.ts` / `backup-codes.ts` hold the crypto behind them, `index.ts` is the
module-internal barrel.
**Published** — nothing. No sibling imports it. There is no admin recovery path: a lost factor is
a technician's hand edit in the database ([the procedure](../operate/locked-out-account.md)).
**Breaks if you change** — `TwoFactorMethodRecord`. One shape serves every method, so a new field
is a schema change in `users`, not here.
:::

## A registry, not a branch

Gaining a channel means adding a handler. Everything above `registry.ts` — services, controllers,
the contract — deals in a `method` string and a handler looked up from it, so no login-flow
`switch` grows a third arm.

| Member          | What it answers                                                       |
| --------------- | --------------------------------------------------------------------- |
| `name`          | the wire name, stored on the entry and carried by the contract        |
| `delivers`      | does the server send the code, or does a device derive it?            |
| `available()`   | can this **deployment** run the method at all?                        |
| `eligibility()` | may this **account** enroll it — a verified address, a verified phone |
| `target()`      | the masked destination, so no client has to redact one                |
| `setup()`       | arm whatever the caller needs to produce a first code                 |
| `verify()`      | check a typed code, advancing the replay guard or burning the code    |
| `send?()`       | deliver a fresh code — present exactly when `delivers` is true        |

::: warning Handlers persist nothing, but their own conditional writes
A handler mutates the entry it is handed and returns. Its only writes are conditional ones: TOTP's replay mark, and a delivered code spent or counted. They are conditional so two requests cannot pass one code. Persisting the rest is the calling service's job,
which is what lets **one** save cover the factor, the backup codes and the account flag together —
three writes could half-apply and leave an account whose flag says "armed" and whose methods say
otherwise.
:::

Two ship. `HANDLERS` declares their order, and that order is the client's offer order — a device
method first, because it costs no round-trip and no mailbox:

| Method  | `delivers` | `available()` when                        |
| ------- | ---------- | ----------------------------------------- |
| `totp`  | no         | always — it needs no channel and no proof |
| `email` | yes        | the mail transport delivers               |

`twoFactorMethod(name)` answers `undefined` for an unknown method **and** for one this deployment
has switched off. One answer for two cases, on purpose: a caller learns nothing from being told a
channel exists but is unavailable.

## Enrollment is two steps, and the halfway state is real

`enrolledAt` is the whole distinction. Setup arms a secret so the caller can produce a code;
nothing guards a login until a code proves the caller actually received it.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 32, 'rankSpacing': 46}}}%%
flowchart LR
    N["no entry"] --> S["POST .../setup<br/><i>secret armed, enrolledAt ABSENT</i>"]
    S --> C["POST .../confirm<br/><i>a right code sets enrolledAt</i>"]
    C --> A["armed — guards every login"]
    S -.->|"abandoned"| S
    A --> D["POST .../methods/:method/remove<br/><i>this one only</i>"]
    A --> X["POST /account/2fa/disable<br/><i>all of them, plus the codes</i>"]

    classDef half fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef ok fill:#ccfbf1,stroke:#0f766e,color:#111827;
    classDef gone fill:#fee2e2,stroke:#dc2626,color:#111827;
    class S half;
    class A,C ok;
    class D,X gone;
```

A half-enrolled entry is **ignored by login**, not cleaned up: re-running setup overwrites it.

**Replacing an armed authenticator app disarms nothing.** Setup on an armed `totp` entry parks the
new secret in `pendingAuthenticator` (`_id`, `secret`, `startedAt`; `select: false`, never on the
wire or in the data export) and leaves the armed entry as it is, so a replace abandoned halfway
leaves the app that works. The confirm checks the code against the pending secret, then swaps it
in with **one filtered write** (`swapAuthenticator`): the entry takes the pending `_id` (so the
secret's AAD still matches with no re-encryption), the matched step becomes its replay mark, and the
pending slot is cleared; the session epoch moves in the same transaction, after the swap landed. The filter refuses a pending secret that is
not the one verified, is older than 10 minutes, or started before the account's last session
epoch. Remove and disable clear it; `reencrypt` walks it. An armed **email** cannot be replaced at
all (`422` before any code is checked): its code goes to the same address either way.

## What the user document carries

The fields live on [`users`](./users.md)' `User`, because that is the account record. This module
is the only writer.

Why they stay there rather than in a collection of their own: they are **bounded** (a handful of
entries and ten digests), **read at every login** next to the password hash, and **die with the
user**, so a second collection would add a join and a deletion step for nothing. The races that
motivated asking were not about storage, so they are fixed in the write below. Revisit when a
factor can be many per account, such as passkeys.

| Field                     | Holds                                            | On the contract?                          |
| ------------------------- | ------------------------------------------------ | ----------------------------------------- |
| `twoFactorMethods[]`      | one `TwoFactorMethodRecord` per method           | no — `select: false` credential material  |
| `pendingAuthenticator`    | the new app waiting for its confirm              | no — same                                 |
| `mfaTotalFailures`        | wrong codes in a row over every window           | no — off the wire                         |
| `twoFactorBackupCodes[]`  | salted scrypt of ten one-time codes              | no — same                                 |
| `twoFactorBackupCodeSalt` | the one salt every entry above is scrypt'd under | no — same                                 |
| `twoFactorEnabledAt`      | when the account first armed anything            | **yes**, the only 2FA field a client sees |

One record shape serves every method, rather than a collection per channel: a deployment that
gains a channel adds a handler, not a migration. Device fields (`secret`, `lastUsedStep`) and
delivered fields (`codeHash`, `codeExpiresAt`, `codeSentAt`, `codeAttempts`) are all optional on
the same record, and which half a method uses follows from its `delivers`.

## Concurrent writes

A factor is armed, replaced, removed or turned off, and backup codes are replaced, only while the
account's session epoch is still the request's ([credential writes](./account-sessions-cookie.md#credential-writes)).
Arming moves the epoch, so of two factors confirmed at the same instant one is armed (`200`) and
the other is refused (`401`) and confirmed again with a new code. The write itself stays planned
from the copy loaded before it, so it sends only what this request changed: a code a sign-in spent
meanwhile stays spent.

Two requests on one account run side by side: a login that is mailing a code, a confirm, a TOTP
check. A `save()` of the whole `twoFactorMethods` array would let the slower one write back what it
loaded, which undid a TOTP step the faster one had just claimed (the RFC 6238 §5.2 replay window)
and made unrelated requests fail each other with a lost-race `412`.

So `accountUserService.persistTwoFactorMethods` writes a **diff**, not the array:

```mermaid
flowchart LR
    L[request loads its copy] --> M[handlers change fields on entries]
    M --> P[planTwoFactorWrite<br/>per-entry set / unset,<br/>entries added, methods dropped,<br/>account-level fields]
    P --> W[one updateOne with an<br/>aggregation pipeline]
    W --> D[(users)]
    C[claimTotpStep<br/>conditional write] --> D
```

- **Per entry, by the entry's `_id`.** Only the fields the request assigned are written, so a
  request that touched `email` cannot disturb `totp`, and a neighbour spliced away changes nothing.
- **`lastUsedStep` is never set by this write.** `claimTotpStep` owns the high-water mark; the
  in-memory copy of it is only a mirror. Re-enrolling still clears it, because a new secret starts
  over.
- **Removal is named.** The loaded copy no longer holds a removed entry, so the caller says which
  method (or `'all'`) to drop. An entry two requests both started is kept once.
- **One write.** The backup codes (when set outright) ride in the same update. The session epoch
  moves in the same transaction (`bumpSessionEpoch`), so a factor change and its session revocation
  still land together, and a plan built on an old copy of the account cannot lower the epoch.
- **The armed flag is derived inside the write.** The copy never sends `twoFactorEnabledAt`: a
  final pipeline stage sets it (keeping its date) when any stored entry is armed, and removes it
  otherwise. Two removals, or a restart beside a confirm, can no longer leave the flag disagreeing
  with the factors.
- **The first backup-code set is minted inside the write too.** `confirm` sends a candidate set;
  it is stored only if the account holds none by then, and the response shows the codes only when
  the stored salt is the request's own. Turning 2FA off discards the set in the same stage, only
  when no entry is armed.
- **A backup code is spent by its own conditional write.** `spendBackupCode` pulls the one digest
  while it is still stored, so of two requests carrying the same code exactly one takes it, and a
  list regenerated in between (other digests) is never resurrected. The loaded copy is mirrored
  and left unmodified, so the diff above never sends the list back.
- **Not an edit.** The update runs with `timestamps: false`: it moves neither `updatedAt` nor the
  `ETag` an admin editor holds, like the other credential bookkeeping writes.

A mailed code is checked by a pure function (`checkDeliveredCode`: none, expired, match, miss) and
paid for by a conditional write, never a read-modify-write on the loaded copy:

- **Spend.** `spendDeliveredCode` unsets the code only while the SAME digest is still stored,
  unexpired and under its attempt ceiling. Of two requests carrying one code, one matches.
- **Miss.** `recordDeliveredMiss` `$inc`s the counter, then burns the code if the STORED counter
  reached the ceiling. Parallel wrong guesses are each counted; a right code arriving after the
  ceiling finds the spend filter closed.
- **Step-up code.** `reauthCode` rides the same two doors (slot `reauth`), and its arming is a
  `timestamps: false` write, so sending a code is no edit of the account and moves no `ETag`.

The per-account reservation above still bounds guessing across codes; these writes make the
per-code ceiling real.

## The endpoint surface, and what guards each one

Reading your own factors is not a privileged act. Changing them is, and every mutation sits behind
**critical** fresh auth — see [Sessions](./account-sessions.md#freshness-auth-time-and-amr).

Which guard sits on which route is `src/modules/account/routes.ts`. The rule that shapes it:

- `GET /account/2fa` is `isAuth` only: your own status.
- Every mutation (`setup`, `send`, `confirm`, `remove`, `disable`, `backup-codes`) needs critical fresh
  auth, and `setup`, `remove`, `disable` and `backup-codes` also need a valid code once any factor is
  armed. `send` adds `accountCodeSendLimiter` and works for an armed delivered method only.
- The two login routes (`/account/login/2fa/send`, `/account/login/2fa`) are public, behind
  `credentialLimiters` and their own limiter.

The two login routes are public because they must be: the caller has no session yet, which is the
entire point of the step. What stands in for one is the challenge — see
[Security](../understand/security-two-factor.md#the-challenge-is-a-claim-check-not-a-code) for why it is a
single-use `verificationtokens` row rather than a JWT.

::: warning One route ordering is load-bearing
`/login/2fa/send` is registered **above** `/login/2fa`. Express matches in registration order, so
moving it changes which handler answers.
:::

Why a mutation needs a code on top of a fresh session, and why removing one method is held to the
same bar as removing all of them, is argued in
[Security](../understand/security-two-factor.md#the-controls-and-which-attack-each-one-answers).

## Changing factors needs a factor

Once any factor is armed, **every** `setup` — replacing one, or adding a second method — carries a
`code` from an armed factor or an unused backup code, the same `verifyAnyFactor` that removing one
asks for. The **first** factor needs only the fresh password: there is nothing to prove yet, and a
backup code is the route for someone who lost their phone. Without the rule a stolen-but-fresh
session could disarm the factor it would otherwise have to pass (OWASP MFA Cheat Sheet, "Changing
MFA Factors"; NIST SP 800-63B).

Every check of an **armed** factor — those calls, and the login challenge's code step — shares one
per-account cap of **wrong** codes. The tenth code of a window is the one that locks, and its miss
answers the lock: `429` with the wait in `Retry-After` (and the same number in `details.retryAfter`),
the minutes in the sentence, never a `422` followed by a `429`. The owner is mailed once, after a
real miss (`account.two-factor-locked`). The counter is a Mongo field on the user, not a Redis
budget: the write is free, it survives a cache outage, and one count covers every place a code is
typed. The attempt is **reserved before it is compared** — one atomic `findOneAndUpdate` — because a
check-then-increment races: parallel guesses would all read "under the cap". A right code hands the
counter back. Enrolment `/confirm` never counts: no factor is armed there yet.

```mermaid
flowchart TD
    R["a code arrives"] --> L{"window locked?"}
    L -- yes --> T["429, the wait"]
    L -- no --> S{"running total ≥ 100?"}
    S -- yes --> B["backup codes only"]
    S -- no --> W["every armed factor, then backup codes"]
    B --> M{"matched?"}
    W --> M
    M -- yes --> C["clear window, lock and total"]
    M -- no --> K["count in the total only if a readable app or a live emailed code was compared"]
    K --> Z{"this reservation locked?"}
    Z -- yes --> T
    Z -- no --> O["422: wrong code, or 'switched off' at the stop"]
```

The lock **doubles** with each lock of a run: 15 minutes, then 30, 60, 120, never more than 2 hours
(`account/rules.yaml`: `lockMs`, `lockMaxMs`). The length is read off the running total
(`k = max(1, ceil(total / 10))`) inside the reservation, so two parallel reservations at the edge
agree. A completed password reset ends the **wait** (the window count and the lock) and never the
**total**.

**The running total** (`mfaTotalFailures`) counts wrong codes in a row across every window, and only
a miss that compared a readable app or a live emailed code: an unreadable app secret, or an expired
code, is no guess. At `maxTotalFailures` (100, NIST SP 800-63B 3.2.2) the app and emailed codes are
**skipped, never removed**: only a backup code is tried, and a code that is not one answers `422`
`TWO_FACTOR_FACTORS_OFF` with its own sentence (not a `429`: waiting does not help). The status
read (`GET /account/2fa`) carries `factorsOff: true` only while this holds, and leaves the key out
otherwise, never `null`; the screens use it to hide "Email me a code" and to switch the code field
to a backup code. A backup code that matches clears the
total, the window and the lock, and the factors work again. About 14 hours of guessing reach 100.
Anyone who knows the password can switch the app off this way on purpose, so the backup codes are
the way back, and an owner with none left needs a technician ([the procedure](../operate/locked-out-account.md)).
One exception removes a factor: [undoing an email change](./account-proof-and-export.md#undo-reclaims)
takes away an app armed since that change was first asked for, never on a staff account. An undo that
leaves no app on also clears the total, the window and the lock, so emailed codes work again.

**A code typed with spaces, dashes or capitals is accepted.** Every door cleans it the same way
(`cleanTypedCode`: letters and digits only, lower case) before comparing: the login challenge, the
code of setup, remove, disable and backup-codes, the confirm, and the step-up mailed code. The rule
is data for the PHP twin: `src/modules/account/cases/code-normalization.cases.yaml`.

**An unreadable app secret** (a key lost or swapped) compares nothing for an armed entry: the
other factors are tried, the failure is logged with the account id, counted
(`auth_two_factor_secret_unreadable_total`, alert `TwoFactorSecretUnreadable`), and no lock mail
follows. The confirm of a fresh secret still errors: that is the person's own enrolment. Login's own guesses are also capped
per challenge (`NODE_MFA_CHALLENGE_MAX`), keyed on the challenge cookie when an OAuth login carries
it there.

An account whose only factor is **delivered** has nothing to read a code from, so
`POST /account/2fa/methods/:method/send` mails one to the signed-in caller — armed delivered methods
only, paced by the same 30 s per-code cooldown and by its own per-account hourly budget
(`NODE_MFA_ACCOUNT_SEND_MAX`).

```mermaid
sequenceDiagram
    participant U as Signed-in caller
    participant A as API
    U->>A: POST .../email/send
    A-->>U: code mailed (masked address)
    U->>A: POST .../methods/totp/setup { code }
    A->>A: verify code, then park the new secret beside the armed app
    A-->>U: setup payload
```

`send` also serves a delivered method whose **enrolment is pending**, while its code is live: the
enrolment screen's resend goes through it, with the same cooldown and hourly budget. A pending
code that has expired or burned its attempts answers `422` "start again". The login challenge's
send stays armed-only.

`setup` is **audited** (`auth.two_factor.setup`) whatever happens: success, a wrong code, a
locked account, a missing code.

Every add or replace, removal, "2FA turned off" and backup-code replacement also **mails the account holder** out of band
(`account.two-factor-changed`), because a change from a stolen session is otherwise silent.

## Staff need an authenticator app

A staff role (any role in either scope: manager, support, editor, moderator, admin,
operator) **grants nothing while no authenticator app is armed**. Every staff role reads customer
personal data, so a password alone is not enough for one (NIST SP 800-53 IA-2(1), OWASP ASVS 6.3.3).
Only an app counts: a mailed code is not a second factor for a role like this (ASVS 6.3.6; NIST
SP 800-63B-4 does not take email as out-of-band).

```mermaid
flowchart LR
    S[Staff request] --> A{Authenticator<br/>app armed?}
    A -- yes --> R[Role's rules plus the customer's]
    A -- no --> C[Customer's rules only]
    C --> G{Staff door?}
    G -- yes --> E["403 SECOND_FACTOR_ENROLLMENT_REQUIRED"]
    G -- no --> O[Served as a customer]
```

- **Read fresh on every request** (`authenticatorEnabledAt` on the user, derived with
  `twoFactorEnabledAt` in the same write). A role granted to an account with no app is withheld on
  its very next request; enrolling unlocks it on the next one. No session is revoked either way.
- **The account keeps its customer powers and can enrol**, so nobody is locked out of the app that
  unlocks the role. `403 SECOND_FACTOR_ENROLLMENT_REQUIRED` is said only to a session that WOULD
  hold the rule once enrolled; anyone else gets the plain refusal.
- **The `abilities` on `GET /account` carry `secondFactorRequired`**, so a client shows an "enrol to use
  your staff tools" prompt instead of a staff menu the server will refuse.
- **Taking the app away announces it** (`account.authenticator_removed`, written in the SAME
  transaction as the removal, so it exists exactly when the app is gone; a failing insert aborts the
  removal, a transient failure retries both). Nothing on core subscribes to it. The keys the staff
  member created keep the rules they were created with: a key acts as itself and is never
  re-floored against its creator. API keys themselves carry no second factor, by design.
- **The system actor is no person** and is never gated.

## Mails, notices and audit actions

| What                                                                                                    | Sent or recorded when                                                                                                                                  | Who is told           |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- |
| `account.two-factor-code`                                                                               | a login with the email factor, setting it up, or "Confirm it's you" with an emailed code (neutral copy)                                                | the account owner     |
| `account.two-factor-changed`                                                                            | a method is added or replaced, removed, 2FA is turned off, or the backup codes are replaced                                                            | the account owner     |
| `account.email-change-undone`                                                                           | an email change is undone; says whether an app armed since was removed and what stays armed, and asks for new backup codes while emailed codes stay on | the account owner     |
| `account.two-factor-locked`                                                                             | the tenth wrong code of a window, after a real miss; carries the wait, and a stop line at 100                                                          | the account owner     |
| `account.two-factor-backup-code-used`                                                                   | a backup code signs someone in, or confirms it is them for a guarded action, with the count left                                                       | the account owner     |
| `auth.two_factor.setup`                                                                                 | a setup was started: success, wrong code, locked, no code                                                                                              | the audit trail       |
| `auth.two_factor.enrolled` / `disabled` / `code_sent` / `challenge_failed` / `backup_codes_regenerated` | the action of that name                                                                                                                                | the audit trail       |
| `account.authenticator_removed`                                                                         | the last app of an account holding a staff role goes (same transaction as the removal; outbox)                                                         | no subscriber on core |

The [email undo](./account-proof-and-export.md#undo-reclaims) that removes an app records
`auth.two_factor.disabled` with `reason: 'email-change-undo'` and does not send
`account.two-factor-changed`.

A backup code that proves a sign-in, a re-check, a setup, a removal, a turn-off or a regeneration
leaves `factor: 'backup-code'` in the audit row's metadata (not `backupCode`: the audit scrubber
redacts any key containing "backupcode"). Only a sign-in and a re-check also send the "backup code
used" mail: the other actions mail already. The error sentences are translations (`account.two-factor.*`),
not error codes: the app-wide codes carry `RATE_LIMITED` for the lock and a plain validation error
for the others.

## Adding a channel

1. Write the handler under `methods/` — one file, satisfying `TwoFactorMethodHandler`.
2. Add it to `HANDLERS` in `registry.ts`, in the position a client should offer it.
3. Gate `available()` on whatever the channel needs, the way `email` gates on the mail transport delivering.

No service, controller, contract or schema change. That is the property the registry exists to buy,
and the reason `sms` is described everywhere as "a third handler and no other change".

## Libraries

`account` is the only module that uses `otplib` (the demo scenarios also import it to compute codes) — see [Package Dependencies](../reference/package-dependencies.md) for
where it sits among everything else this repo depends on.

| Library                             | Maintained             | What it costs you                                                 |
| ----------------------------------- | ---------------------- | ----------------------------------------------------------------- |
| `otplib` (chosen)                   | active, typed          | RFC 4226/6238 TOTP + HOTP, a QR-ready `generateURI`, nothing else |
| `speakeasy`                         | unmaintained for years | the same RFCs, but a security-relevant dependency nobody patches  |
| hand-rolled HMAC-SHA1 time-stepping | —                      | exactly the kind of crypto `CLAUDE.md` rules out writing by hand  |

A delivered code (`account/two-factor/delivered-codes.ts`) is the one exception to the encryption-key rings: it is never persisted across a rotation (`DELIVERED_CODE_TTL_MS` is ten minutes), so it always signs and verifies against `ring[0]`. A rotation mid-flight invalidates a code in transit, the same trade the JWT rotation makes for a session mid-refresh. `NODE_TOTP_ENCRYPTION_KEY` is a ring of the same shape as the JWT secrets, but its labels are HKDF subkeys, not a hash of the secret. See [Key rotation](../understand/security-rotation.md).

## Read next

- [`account`](./account.md) — the module this belongs to
- [Sessions](./account-sessions.md) — the tokens a completed 2FA login mints, and `amr`
- [Security](../understand/security-two-factor.md#two-factor-authentication) — the crypto, the controls, the gaps
- [`users`](./users.md) — where the factors are stored
- [OAuth](./account-oauth.md) — the other way in, and it consults 2FA like the password login
