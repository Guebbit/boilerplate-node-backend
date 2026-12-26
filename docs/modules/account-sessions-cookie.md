---
type: concept
audience: [developer]
---

# Cookie mode and where sessions live

The `cookie` session mode: one random id, its flags, where sessions are stored and how logout everywhere ends them.

## `cookie` mode: one random id {#cookie-mode}

A login makes `ses_` plus 32 random bytes (base64url). Only its sha256 is stored, in a `sessions` row
with `mode: 'cookie'`: the account, a `familyId` (the id the owner sees), `authTime` and `amr` (the
step-up proof), the "remember me" tier, `startedAt` and the expiry. `lastUsedAt` is written at most once
a minute, so a busy tab does not write on every request.

```mermaid
flowchart TD
    R["a request"] --> H{"Authorization: Bearer?"}
    H -->|"sk_… or pat_…"| K["API key or personal token"]
    H -->|"ses_… or a JWT"| B["resolveBearer"]
    H -->|"no header"| C{"cookie authenticates<br/>in this mode?"}
    C -->|"no (jwt)"| N["anonymous"]
    C -->|"yes"| O{"unsafe method?"}
    O -->|"no"| X["resolveCookie"]
    O -->|"yes"| M{"Origin allowed<br/>(or absent)?"}
    M -->|"no"| F["403, nothing runs"]
    M -->|"yes"| X
    B --> P["findByHash → row live? → account may sign in?<br/>row's epoch the account's? → roles"]
    X --> P
    P --> A["AuthContext"]
```

- **Step-up.** `authTime` is stored at login and written again only by `POST /account/reauth`.
  Plain use never touches it, so a session kept alive for a month still asks for the password before
  money or deletion.
- **A re-proof replaces the id**, keeping the row's `familyId`, `startedAt` and expiry: the
  successor is stored first, the old row deleted second, so a failure between leaves two sessions,
  not none. A password change and a factor change delete every session first, so the controller
  reads the caller's session BEFORE the change (`sessionSnapshotOf`) and the re-mint continues it.
- **Logging out** deletes the digest's whole family (`removeFamilyByHash`); "log out that device"
  deletes by `familyId`, and clears the caller's own cookies when the family is its own;
  logout-everywhere moves the epoch and deletes every row. The epoch refuses what a failed delete
  would leave behind: a row whose `epoch` is not the account's never resolves.
- **A `ses_…` Bearer** is resolved exactly like the cookie, and is how every non-browser client logs
  in (`transport: "bearer"`). Because a header is not ambient, it is not origin-checked.
- **The origin check** is in `getAuth`, the one place a caller is resolved; see
  [Two ways to stay signed in](../understand/sessions.md#the-cookie-asks-for-a-check-on-every-write).
  `POST /account/refresh` answers 404 here.

## The cookie, flag by flag {#the-cookie-flag-by-flag}

The name is `__Host-session` in both modes: the prefix makes a browser refuse the cookie unless it is
`Secure`, `Path=/` and Domain-less. In `jwt` mode refresh is a `POST`, and refresh, logout and the SSE
stream answer 403 to a request naming an `Origin` that is not an allowed frontend origin (the same
list CORS uses), so a request from someone else's page cannot act on the cookie. In `cookie` mode the
same check covers every state-changing request the cookie authenticates.

| Flag       | Value           | Why                                                                                  |
| ---------- | --------------- | ------------------------------------------------------------------------------------ |
| `httpOnly` | `true`          | The credential (refresh token or session id) is long-lived; script must not read it. |
| `secure`   | `true`, always  | The `__Host-` name requires it; browsers accept `Secure` cookies from `localhost`.   |
| `sameSite` | `lax`           | Survives a top-level navigation back into the app; refuses cross-site form posts.    |
| `path`     | `/`             | The endpoints that read it are on different paths; `__Host-` needs it.               |
| `domain`   | none            | Host-locked: a sibling subdomain cannot set or overwrite the cookie.                 |
| `maxAge`   | the chosen tier | The cookie expires when the token does, rather than outliving it.                    |

`setHostCookie` (`session/cookies.ts`) is the one function that writes these flags: for this cookie,
the device one and the seven of a provider sign-in.

There is a second cookie, `__Host-isAuth`, carrying nothing but a logged-in hint, so the client
shell can render the right chrome before its first request answers. It holds no credential and is
deliberately not `httpOnly` — reading it from script is its entire job. It is `Secure`, as the
`__Host-` prefix requires.

A third cookie is the **familiar-device** one (`session/device-cookie.ts`). It holds up to five
HMACs of account emails under `NODE_DEVICE_COOKIE_SECRET`, names no one and proves no password.
Holding one only skips the per-account failure budget, so an attacker spending that budget cannot
lock the owner out of their own browser. The per-address and per-block budgets still apply.

## Where sessions live {#where-sessions-live}

Two collections, both `account`'s own. Neither is on the user document: an array that grows with
every refresh is the anti-pattern MongoDB names for unbounded arrays, and a credential-bearing one
would have to be loaded (and kept out of every serialization) with the account it hangs off.

```mermaid
erDiagram
    USER ||--o{ SESSION : "signs in as"
    USER ||--o{ VERIFICATION_TOKEN : "holds in flight"
    SESSION {
        ObjectId userId
        ObjectId familyId "the id the owner sees"
        string mode "jwt | cookie"
        string tokenHash "sha256, never the value"
        Date startedAt "when this sign-in began"
        string device "cookie mode: Firefox on Linux"
        Date lastUsedAt
        Date supersededAt "jwt: rotated away"
        Date expiresAt "when it stops working"
        Date purgeAt "when the database deletes it"
    }
    VERIFICATION_TOKEN {
        ObjectId userId
        string type "closed list"
        string tokenHash
        Date sentAt "what a resend cooldown reads"
        Date expiresAt "also when it is deleted"
        string_array amr "MFA challenge only"
        string address "email-change only"
    }
```

| Collection           | One row is                         | Deleted by                                                                                |
| -------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------- |
| `sessions`           | one refresh token, or one sign-in  | its own `purgeAt` (TTL index), a logout, a revoke, an erasure                             |
| `verificationtokens` | one mailed link or login challenge | its own `expiresAt` (TTL index), being spent, a password change, a confirmed email change |

- **A date on the row, not a lifetime on the index.** Both TTL indexes are `expireAfterSeconds: 0`
  on a per-row date, so changing `NODE_SESSION_TIME_*` never rebuilds an index, and a
  rotated-away row can be given an earlier date than its original expiry. The database's monitor
  runs about once a minute, so every read also checks `expiresAt`: a row past it is dead whether or
  not it has been deleted yet.
- **One live link per kind, atomically.** A reset, verification, email-change, undo and OAuth-link token each
  allow one live row per account, enforced by a partial unique index on `(userId, type)` for those
  kinds only. Issuing is one upsert, so two simultaneous requests cannot leave two working links. A
  deletion confirmation and an MFA challenge may be several at once, and are not in that index.
- **An email-change link names its address** (`address`): the click compares it with the one waiting
  on the account, so a link proves only the mailbox it was mailed to.
- **The kinds are a closed list** (`VERIFICATION_TOKEN_TYPES` in `token-types.ts`), the schema's
  enum: a misspelt kind is refused at the write, instead of being stored and never purged.
- **What stays on the user:** the password, the second factors, the linked providers and the session
  epoch. They are bounded, and the epoch has to commit with the credential write that moves it.
- **Deactivating or soft-deleting an account** moves the epoch in the same transaction, which refuses every
  session at once; the rows then age out by their own date. Nothing here reaches into `sessions`
  from `users`.

### What the session list shows

Each entry carries the time the sign-in began (`createdAt`, which a re-proof does not move) and
when it was last used. A `jwt` row per rotation would repeat one sign-in, so the list keeps only the
newest row of each family.

`cookie` mode adds a coarse `device` label such as "Firefox on Linux". `device-label.ts` parses
the `User-Agent` once, at login, with `bowser`, and keeps the browser and the system only (never a
version, an address or the raw header). The label lives on the row, so it is exported with the
session and erased with it. A client naming neither (curl, a script) gets no label, and `jwt` mode
keeps none.

## Logout everywhere {#logout-everywhere}

Every session an account holds is a row, which is what makes "log me out of every device" one
`deleteMany` rather than a token blocklist. The epoch (below) is the part that matters; the delete
is what keeps `GET /account/sessions` honest.

### The session epoch

Removing refresh tokens does not touch an access token already handed out (stateless, ten minutes)
except through its `sid` claim: every `jwt` access token names its session family, and the bearer
resolver checks that the family still has an unexpired row, so revoking one session (by id, or a
plain logout) stops its access tokens at once. Any unexpired row counts, rotated away or not: a
rotation supersedes the old row before it stores the successor. Ending a session deletes its whole
family, never only the presented row, so a predecessor inside the grace window dies with it. And
every "I may be compromised" event also moves `tokensValidAfter` on the user. Its value, in
milliseconds (`0` when it never moved), is the account's **epoch**, and a session carries the epoch
it was proved under: the `session_epoch` claim in both `jwt` tokens, the `epoch` of a `cookie` row.
A session lives only while its epoch **equals** the account's, whatever the clocks say, so a login
in the second of a change, or in the gap between the change's stamp and its commit, dies with it.
The resolver checks it for an access token, `verifyRefreshToken` and the rotation for a refresh one,
and the mint for a new session. A session with no epoch is dead. `auth_time` stays, for step-up
only. Everyone signs in once more after the release that introduced it, since old sessions carry none.

A request carries the epoch of its session (`AuthContext.sessionEpoch`). A personal token or a shop key
made by a session stores the epoch too, and is revoked unless its epoch is the one an event
stored **or a later one** (order, not equality: a redelivered event must spare what a new login
made). One with no epoch is revoked. A token's own resolver never reads it: a token acts as its
owner, not as a session.

| Event                                 | Epoch moves                                                                              | The caller                                                                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| logout everywhere                     | yes                                                                                      | signed out too                                                                          |
| password change                       | yes, and pending one-time tokens and MFA challenges are purged                           | survives: re-minted under the epoch the change stored                                   |
| password reset                        | yes, and pending one-time tokens and MFA challenges are purged                           | n/a: the reset link is the credential                                                   |
| 2FA factor armed, removed or disabled | yes                                                                                      | survives: refresh cookie re-minted, the client's next `/refresh` swaps the access token |
| email change confirmed                | yes, and pending one-time tokens and MFA challenges are purged                           | the confirming request is usually the mailbox, not a session                            |
| email change undone ("not me")        | yes, with the restore (alone if that fails); pending links purged, a new reset link made | n/a: the undo link is the credential                                                    |
| refresh reuse detected                | yes                                                                                      | n/a                                                                                     |
| admin ban or soft delete              | yes, in the same transaction as `active` / `deletedAt`; a ban also purges pending links  | n/a: an unban or a restore does not bring the old tokens back                           |
| plain logout                          | no, but its session family goes, so its access token stops at once                       | n/a                                                                                     |

### One table, keyed by cause {#revocation}

`REVOCATION` (`domain/revocation.ts`) lists every cause once: where its epoch is written, whether
pending links are purged, whether it announces `account.sessions_revoked`, whether the caller is
re-minted, and which session modes it applies to. `revokeFor(cause, userId)` in
`services/revocation.ts` acts on a row; the reasons an event can carry (`SessionsRevokedReason`),
and so the cases `api-keys` and `personal-tokens` mail about, are derived from the rows that announce. The event carries `endedAt`, the epoch the move stored; a subscriber revokes what was made under an earlier one, so a redelivery never reaches a credential a new login made after. Adding a cause
means adding a row, and the compiler asks for its test trigger.

`deletion-scheduled` is the row for `DELETE /account` ([scheduled deletion](./account.md#scheduled-deletion)):
the epoch moves in the same transaction as the deletion stamp, the pending links (reset, verification, email change, login challenges)
are purged, nothing is announced to `api-keys` from here (the keys keep working; `api-keys` hears `users`'
`user.deletion_scheduled` and mails the key managers), and the caller is not re-minted. The `account-restore` link is minted after
this purge, and is deliberately not among the links it kills.

**Where the epoch is written.** By one function, `bumpSessionEpoch`, which stores
`max(at, stored + 1 ms)` in a single atomic update and answers the value stored: the epoch never
goes down, and two moves in one millisecond are two epochs. It runs in the transaction of the
credential's own write, so a second write failing cannot leave an old session live: the password's,
the authenticator swap's, the factor's, the email change's. Two
cases stand apart. Logout everywhere writes the epoch and its `account.sessions_revoked`
[outbox](../understand/outbox.md) row in one transaction. The email undo commits the epoch, that row
and the restored address in **one** transaction, so no subscriber reads the account before its old
address is back, and the list of what was revoked is mailed there. When the restore does not go
through (409: the old address was taken meanwhile), epoch and row commit on their own: the thief is
out when the owner retries (the undo link survives that 409, see
[Spending a link](./account-sessions-step-up.md#spending-a-link)), and the list goes to the address
the account still holds. That transaction also takes back [the other ways in](./account-proof-and-export.md#undo-reclaims). Deleting the session rows afterwards is housekeeping; its failure is logged.

### A credential write asks again {#credential-writes}

`getAuth` checks the session once, and the write that follows lands later. So every write that
changes how the account is signed in to or recovered reads the account inside its own transaction
(`loadCurrentAccount`, `services/caller.ts`) and applies only while the account's epoch equals the
**request's**: a password change, an authenticator app armed, replaced or removed, 2FA turned off,
new backup codes, an email-change request, a provider connected or disconnected, and a deletion
request. The write goes to the same document, so a change that commits in between is a write
conflict: the driver runs the transaction again, and the read refuses.

```mermaid
sequenceDiagram
    participant R as a request on its way
    participant U as the user document
    participant O as the owner
    R->>U: in a transaction: read, epoch = the request's
    O->>U: change the password: the epoch moves, commits
    R->>U: write: conflict, the transaction runs again
    R->>U: read: the epoch is not the request's
    Note over R: 401, nothing written
```

A refusal is a plain `401` (`link_expired` for a provider connect, which has no request session of
its own to answer), audited as a failure, with no mail. The resend of an email-change link writes
only the link, so nothing conflicts: it reads the epoch again after issuing it and takes the link
back before the mail. A password reset rests on its link, not on a session, and is not checked.
Starting a factor setup is not checked either: it does nothing without its confirm.

`POST /account/reauth` deletes the session it was given when it re-mints, leaving one live
session rather than two. The caller's re-minted session survives its own bump because it is minted
under the epoch that bump stored.

## Read next

- [account-sessions](./account-sessions.md) — the module's own page
