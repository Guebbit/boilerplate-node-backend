---
type: concept
audience: [developer]
---

# personal-tokens

A person makes a `pat_…` token in their own account, and their own script uses it.

::: warning Outside the e-commerce standard
No shop offers personal tokens, and OWASP API2:2023 (broken authentication) lists a long-lived
bearer as a risk to weigh. This module is kept for the proof of concept and built to be lifted into
a project that is not a shop: delete the folder and no build serves `pat_…` tokens.
:::

::: tip At a glance
**Owns** — personal tokens: create, list, revoke, and the `CredentialResolver` for kind
`personal_token`.
**Depends on** — [`account`](./account.md) for the owner's caller context and the
`account.sessions_revoked` event, [`access`](./access.md) for the staff door, and
[`users`](./users.md) for the owner's name and address.
**Breaks if you change** — the `pat_` prefix (`kernel/authentication.ts` dispatches on it), or the
creation-time check in `services/personal-tokens.ts` that the kernel's cap at the owner's rules relies on.
:::

## Its neighbourhood

<!-- module-graph:personal-tokens:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    personal_tokens["personal-tokens<br/><i>this module</i>"]
    account["account"]
    users["users"]

    personal_tokens --> account
    personal_tokens --> users
    account -. "account.sessions_revoked" .-> personal_tokens

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class account,users generic;
    class personal_tokens centre;
```

<!-- module-graph:personal-tokens:end -->

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule                      | Set                       | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                                  |
| ------------------------- | ------------------------- | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | ------------------------------------------------------------------------------------- |
| `read:PersonalToken`      | `PersonalTokenOwn`        | —       | ✅ own       | ✅ own     | ✅ own    | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | —          | List and read the caller's own personal tokens. Never returns a token's secret.       |
| `create:PersonalToken`    | `PersonalTokenOwn`        | —       | ✅ ⚡c       | ✅ ⚡c     | ✅ ⚡c    | ✅ ⚡c    | ✅ ⚡c   | ✅ ⚡c      | ✅ ⚡c  | —          | —          | Make a personal token for one's own scripts. It can hold only rules the person holds. |
| `delete:PersonalToken`    | `PersonalTokenOwn`        | —       | ✅ own       | ✅ own     | ✅ own    | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | —          | Revoke one's own personal token. Soft and immediate; the row stays readable.          |
| `readAll:PersonalToken`   | `PersonalTokenDisplay`    | —       | —            | —          | —         | —         | —        | —           | ✅      | —          | —          | List every person's personal tokens, with the owner's name. Never returns a secret.   |
| `deleteAll:PersonalToken` | `PersonalTokenManagement` | —       | —            | —          | —         | —         | —        | —           | ✅      | —          | —          | Revoke any person's personal token. The owner is mailed who did it.                   |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## The token {#the-token}

A person's own script needs something to present that is not their password and does not carry the
whole account. A personal token is that: `pat_<8-char prefix>_<32 bytes>`, both halves `base64url`,
shown once, only its sha256 stored (`credentials.ts` uses the same generic half as
[`api-keys`](./api-keys.md), `@infrastructure/security/opaque-credential`).

**It acts as its owner, never above them.** On every call the token holds the rules it was made with
**and** what its owner holds at that moment (`callerInScope` in `kernel/permissions.ts` does the
intersection, so a demoted owner shrinks the token on the very next call). An owner who is banned,
removed or waiting for deletion makes the token `suspended` (401), and an unban or a restore brings
it back. The token's own `lastUsedAt` is stamped at most once a minute; it never stamps the owner's
activity, so a script running all night does not keep an account out of the inactivity sweep.

**It never counts as a fresh login.** Its context has `authTime: 0` and no `amr`, so a rule with a
step-up tier answers 403 `credential_cannot_step_up`, and a token cannot hold such a rule. It also
holds no platform rule and nothing marked `credential: false`. Of the account it reaches only
[the Account group](../understand/security-m2m.md#a-personal-token-is-you) (`read:Account`, `write:Account`:
the owner's profile, sessions list, export status, email doors and consultations, never another person's rows): account
security, keys, tokens and money stay session-only. Every route of this module mounts `isAuth`: a token never manages tokens.

```mermaid
flowchart LR
    REQ["Authorization: Bearer pat_..."] --> DISPATCH{"prefix?"}
    DISPATCH -->|"sk_"| KEY["api-keys' resolver"]
    DISPATCH -->|"pat_"| LOOKUP["findActiveByPrefix"]
    LOOKUP --> HASH{"hash matches?"}
    HASH -->|no| REJECT["401"]
    HASH -->|yes| OWNER{"owner may sign in?"}
    OWNER -->|no| SUSPENDED["401 suspended"]
    OWNER -->|yes| CAP["token's rules ∩ owner's rules now"]
    CAP --> CALLER["the owner's caller, no fresh proof"]
```

## Routes {#routes}

| Route                                  | Rule                       | Who                                                                                                        |
| -------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `GET /account/personal-tokens`         | `read:PersonalToken`       | the caller's own list                                                                                      |
| `GET /account/personal-tokens/options` | `read:PersonalToken`       | what a creation accepts now: the permissions and the latest expiry                                         |
| `GET /account/personal-tokens/:id`     | `read:PersonalToken`       | one of the caller's own                                                                                    |
| `POST /account/personal-tokens`        | `create:PersonalToken` ⚡c | a fresh session                                                                                            |
| `DELETE /account/personal-tokens/:id`  | `delete:PersonalToken`     | one of the caller's own                                                                                    |
| `GET /personal-tokens`                 | `readAll:PersonalToken`    | staff: every person's, with the owner; `credential` (`pat_<publicPrefix>`) and `owner` (account id) filter |
| `DELETE /personal-tokens/:id`          | `deleteAll:PersonalToken`  | staff: any person's                                                                                        |

Every `/account/personal-tokens` read and revoke filters on `userId = caller.id` in the query
itself, never through `accessibleFilterFor`: `readAll` and `deleteAll` also answer the plain verbs,
so an administrator's own list would otherwise show, and revoke, everyone's. Another person's id
answers 404 there, an administrator's request included.

## Limits {#limits}

- A person holds at most **50 live tokens** (409 `PERSONAL_TOKEN_LIMIT_REACHED`), counted again
  after the insert. A burst past the limit can be refused although places are free; trying again is
  enough.
- Every token expires: a date in the future, at most one year out (`maxExpiresAt` on `GET /account/personal-tokens/options`).
- Each rule must be one the person holds when they create it and one a token can hold, or 422 names
  the refused rules.
- **Ending every session also ends the tokens they made; a plain logout does not.** The row stores the account's session epoch
  that the creating session was proved under (`sessionEpoch`, never on the wire, in the export, a mail or a log). The wholesale
  revoke takes every live token whose epoch is older than the one the change stored, however late its row was stamped; a token with
  no epoch is taken too. A token made by a new login after the change carries the new epoch and
  survives a redelivery. No clock is compared, so a login in the change's own second, or a "confirm it's you"
  running during the change, makes no exception: either carries an epoch the change has already left behind.
- **Creation reads the session again after the insert.** When the epoch has already moved, the row
  is deleted unanswered (401) and the secret never leaves. It catches a row inserted after the revoke ran:
  that event has been handled and would not come again. A caller no session carries has no epoch to make a token under, and is refused with 401.
- **Rate limit:** a token has its own bucket (`NODE_API_KEY_RATE_LIMIT_MAX` per window), is never
  refunded by the per-address budget (the refund belongs to `api_key`), and spends its owner's
  upload and note budgets. A person with N tokens used from many addresses still has N buckets: the
  cap of 50 bounds that, and the owner's shared budgets bound writes.

## Mails it sends {#mails}

| Mail                               | When                                                        | Who gets it                   |
| ---------------------------------- | ----------------------------------------------------------- | ----------------------------- |
| `personal-tokens.created`          | A token is created                                          | the owner                     |
| `personal-tokens.revoked`          | Every token is revoked because the sessions ended wholesale | the owner, with the list      |
| `personal-tokens.revoked-by-staff` | Staff revoke someone else's token                           | the owner, naming the revoker |

The created mail tells the reader to reset their password, and that a reset revokes every token and API key.

All three end with a link to the reader's own tokens page in the paired frontend
(`NODE_FRONTEND_LINK_PERSONAL_TOKENS`, default `account/personal-tokens`). It opens the page and does nothing by
itself: no token id, no secret, no one-click revoke.

Revoking your own token sends none. The list is kept by hand, with the
[mails page](../understand/email-and-rendering.md#mails-we-send).

## Who is told {#who-is-told}

The owner, in their own language, and nobody else: a token acts as one person, so there is no
manager to ask to replace it. A redelivered event revokes nothing twice and mails nothing twice.

After an email-change undo, the list goes to the restored address; when the restore was refused
(409), to the address the account still holds
([Where the epoch is written](./account-sessions-cookie.md#revocation)).

## Events it listens to {#events-it-listens-to}

| Event                      | From      | What this module does                                                                                                                                                                     |
| -------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `account.sessions_revoked` | `account` | On every reason (a password change or reset, logout everywhere, an email change undone): revokes the live tokens made under an earlier epoch than `endedAt`, audits it and mails the list |

The event carries `endedAt`, the epoch the change stored. A token is revoked when its `sessionEpoch`
is before that value, or absent: the relay may deliver twice, and a token made after the change by a
new login carries that value or a later one, so it survives the second delivery
([outbox](../understand/outbox.md)).

## Personal data and erasure {#personal-data}

The account export carries a `personalTokens` section: id, name, rules and dates, never the hash or the
prefix. Erasing the account deletes the rows in the erasure transaction.

## Audit {#audit}

`auth.personal_token.created`, `auth.personal_token.revoked`, `admin.personal_token.revoked` and
`system.personal_tokens.revoked_on_compromise`. An act done with a token names the owner
(`actorUserId`) and the token (`actorCredentialId`, `pat_` + 8); find what a token did with
`GET /audit?credential=pat_<publicPrefix>` ([audit-logs](./audit-logs.md)).

## Its answers are never cached

`POST /account/personal-tokens` answers a secret, so every route here is `noStore`
([Redis cache keys](../understand/redis-cache-keys.md#response-headers)).

The create takes no `Idempotency-Key`: the ledger would store the secret. A repeat makes a second token: revoke the extra one ([named exceptions](../understand/idempotency.md#named-exceptions)).

## Its API-standard exception

`DELETE /account/personal-tokens/{id}` and `DELETE /personal-tokens/{id}` answer 204 and keep the row with `revokedAt` set: the
`revoke-keeps-row` difference [`api-keys`](./api-keys.md#its-api-standard-exception) states, for the same reason.

## Read next

- [Security](../understand/security-m2m.md#a-personal-token-is-you) — what a personal token is and is not
- [api-keys](./api-keys.md) — the credential that acts as itself, for partner integrations
- [Authorization theory](../understand/authorization.md) — the model a token's rules come from
