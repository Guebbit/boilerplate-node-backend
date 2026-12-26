---
type: concept
audience: [developer, architect]
---

# Security: machine-to-machine credentials

API keys, personal tokens and other non-human credentials.

## Machine-to-machine credentials

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 40, 'rankSpacing': 45}}}%%
flowchart LR
    REQ["request with a bearer token"] --> G{"starts with sk_ or pat_ ?"}
    G -->|no| JWT["verify as a JWT<br/><i>a person signed in</i>"]
    G -->|"sk_"| CR["CredentialResolver, kind api_key<br/><i>filled by api-keys</i>"]
    G -->|"pat_"| PR["CredentialResolver, kind personal_token<br/><i>filled by personal-tokens</i>"]
    CR --> H["sha256 digest lookup<br/><i>constant-time compare</i>"]
    H --> F["owner banned?<br/><i>the only thing re-read</i>"]
    F --> OK["caller: the key's own id, the rules fixed at creation"]
    PR --> PH["sha256 digest lookup, then the owner"]
    PH --> PO["caller: the owner, the token's rules ∩ the owner's now"]
```

A JWT proves a PERSON signed in; a partner integration or a webhook consumer calling back into the
API has no person behind it, and handing it a person's password would put every request in the
audit trail under that person's name while carrying their whole reach. `api-keys` is the answer: a
revocable, opaque credential a person MINTS, scoped to a subset of their own permissions. `personal-tokens`
is the other one: a person's OWN script, which acts as that person ([a personal token is you](#a-personal-token-is-you)).

**Format and dispatch.** `sk_<8-char prefix>_<32 bytes>` for a key, `pat_<8-char prefix>_<32 bytes>` for
a personal token, both halves `base64url`. `getAuth` (`kernel/middlewares/authorizations.ts`) branches on
the prefix before attempting any JWT verification — a JWT is always base64url of `{"alg"` and so always
begins `eyJ`, so the prefixes can never collide — and sets `request.credentialKind` (`session`, `api_key`
or `personal_token`), the one field every identity guard reads. `kernel/authentication.ts`'s
`CredentialResolver` port keeps one resolver per kind, filled by `api-keys` and `personal-tokens`, the same
"module fills a kernel port" shape `AuthResolver` already establishes; unlike `AuthResolver`, an
unregistered `CredentialResolver` is not an error — a build without the module simply resolves nothing for
that prefix, the same as a token nobody can verify. The mint, parse and digest half both share is
`infrastructure/security/opaque-credential.ts`.

**Storage is a sha256 digest, not encryption.** A credential is verified, never re-signed with, so
there is no plaintext to recover later — `hashToken` (`src/infrastructure/security/hash-token.ts`), the same one-way primitive
session and one-time tokens use: `randomBytes(32)` has no search space for bcrypt/argon2 to make expensive,
so the ~100ms they would cost on every authenticated request buys nothing. Comparison is
constant-time (`constantTimeEqual`, `infrastructure/security/constant-time.ts` — the same helper
`isMetricsScraper` uses, see below), never `===`.

**A key holds a subset of its creator's permissions, floored ONCE, and then acts as itself.** The
subset is checked at CREATION (`api-keys/services/api-keys.ts`), against what the requesting caller
holds right then. After that the key holds exactly those rules (`api-keys/services/resolver.ts`,
registered by `module.ts`) and its caller id is its own: nothing about its creator is re-derived
per request, so a demotion, a deletion request or a removal leaves the key working and the people
who manage keys are mailed to replace it. Only a ban suspends it (an unban brings it back), without
the credential document itself ever being touched. Why: a program built on a key must not stop
because a person changed jobs, and a key that follows its creator makes whoever created it the
program's single point of failure.

**A key can never hold a step-up permission.** `mayHoldOnCredential` (`kernel/ability.ts`) refuses any
permission that carries a `stepUp` tier (`delete:User`, for one) with a 422 at creation, for a key and for a
token alike. A credential never proves a fresh login, so such a permission would be dead on arrival: it is
answered 403 `credential_cannot_step_up` (by `requirePermission` as well as `requireFreshAuth`), never a
challenge a credential cannot clear. GitHub's sudo mode likewise keeps sensitive actions to a fresh human
login. The same function applies the per-kind mark `credential: false | { notFor: [kind] }`.

**A do-not-retry write needs the header.** An API key holding `create:StockMovement` must send an `Idempotency-Key` on stock receipts and stock
adjustments: without it the route answers 400. See [Do-not-retry operations](./idempotency.md#do-not-retry-operations). Each key has its own retry memory, so send a random id: [Which id to send](./idempotency.md#which-id).

**Tenant-scoped only.** A credential can never satisfy a platform-scope rule — `requirePermission`
refuses one outright, distinctly from a missing permission, since this repo's deployment model is a
silo (one organisation per stack) and every real use case is tenant-level.

**Which routes a credential may reach, and how that is kept honest.** Three identity guards, and a
route mounts exactly one:

| Guard                | Admits                         | For                                                                                                                                                                                                                                           |
| -------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `isAuth`             | a human session only           | routes whose subject is the CALLER'S OWN SESSION — cart, wishlist, `account/*` outside the Account group, and `orders`' customer routes, which narrow their reads through `callerScope(authContext)`                                          |
| `isAuthOrOwnerToken` | a session OR a `pat_...` token | routes about the person themselves that a script of theirs may read or write (the Account group's ten); an `sk_` key gets 401 here, since a key is not the person and the controllers read `authContext`                                      |
| `isAuthOrCredential` | a session, a key OR a token    | routes whose subject is DATA, not a session — the tenant's (`users`, `audit-logs`, `webhooks`, the write halves of `locales`) or rows the caller owns (`notes`: a key's `caller.id` is its own id, so `$caller.id` narrows to the key's rows) |

This is a split rather than one widened guard because a key resolves to `request.caller`
with NO `authContext` (a token carries its owner's, built by the kernel with `authTime: 0` and no `amr`), and roughly a hundred reads across the modules assume one is present — many
written `request.authContext!.id`, an assertion sound only while `isAuth` admits nothing else.
Widening `isAuth` would turn each of those into a `TypeError` and a 500 on exactly the routes where
a machine credential makes least sense. With the split, a route whose author forgets to think about
credentials gets `isAuth` and answers 401 — the direction an auth mistake should fail in.

Mount `isAuthOrCredential` only where both hold, and both are checkable rather than a matter of
taste: every guard on the route asks for a tenant-scoped rule (an owner condition is fine: it resolves
from `caller.id`, which a key has), and no controller it reaches reads `request.authContext`.
Both halves are asserted, both by `tests/cross-cutting/authenticated-controllers.test.ts`: it
reads Express's own resolved chain per route, refusing an `authContext!` read behind anything but
`isAuth` or `isAuthOrOwnerToken` and a `requirePermission` rule scoped to the platform behind `isAuthOrCredential` (a
key gets 403 on any platform rule). A controller that starts reading `authContext`, or a route
behind the credential guard that starts asking a platform rule, fails the suite rather than
production.
`tests/cross-cutting/api-key-authentication.test.ts` drives a real credential over the real chain (admitted where its rule matches, 403 where
it does not, 401 on a session-only route), and refuses a module whose `routes.ts` mounts both `isAuth` and `isAuthOrCredential`.

**A key's read permissions count.** `products` reads narrow through `callerScope(request.caller)`,
which a session and a key both set, so a key holding `readAll:Product` sees drafts and soft-deleted
rows exactly as a session with it does, and the response cache bypass follows from the same filter
(`hasAnonymousReadScope`). A resolved credential never holds fewer keys than a stranger: the public
baseline is unioned in (`api-keys/services/resolver.ts`), so a key minted for something else still
reads the published catalogue instead of an empty one.

Two exclusions are decisions, not consequences, and each says so at its mount:

- **`api-keys` itself.** It reads no `authContext` and would qualify mechanically. A credential
  that can mint credentials is one that never has to be rotated, so minting stays a human act.
- **`orders`.** Its staff routes (`readAll:Order`, `updateAll:Order`) would qualify, but the same router carries the
  customer's own `/:id`, `/:id/cancel` and `/:id/invoice`. The purchase holds already are their own router, and that
  one admits a key.

A route behind `isAuthOrCredential` may carry `requireFreshAuthWhen`: three of `users`' routes do. Both of its
predicates (`changesPowers`, `switchesAccount`, `users/routes.ts:46,59`) ask only a caller who holds `assign:Role`, which no
credential can hold (`credential: false`), so a credential never reaches the step-up check there. A credential that did
reach `requireFreshAuth`, or a rule with its own `stepUp` tier in `requirePermission`, is answered **403**
`credential_cannot_step_up` by both guards, never a 401 challenge it cannot clear. A credential meets that only if its
rule gained a tier after the mint, because `mayHoldOnCredential` refuses such a rule.

**Lifecycle.** The plaintext is shown exactly once, in `POST /api-keys`'s response. Revoke
(`DELETE /api-keys/{id}`) is a soft state change — `revokedAt`, not a delete — so a revoked key's
audit history stays readable; revoking twice is a no-op, not a 404. A required `expiresAt` refuses
the credential past that instant with no revoke needed. `lastUsedAt` is stamped by a successful
resolve at most once a minute, fire-and-forget, so a partner integration that stopped calling can be found and cleaned up.
A revoke takes the key's access away and nothing else: a webhook it created keeps running. What it
did is listed by `GET /audit?credential=sk_…`, within the audit retention window.

## A personal token is you {#a-personal-token-is-you}

A key is a program with rights of its own. A personal token is the opposite: a `pat_…` token a person makes in
their own account for their own script, so it **is** that person, at most as much as they hold at this very
call. The module is [personal-tokens](../modules/personal-tokens.md) and is outside the e-commerce standard (a
proof of concept, built to be lifted out).

- **The kernel caps it, in one place.** `callerInScope` (`kernel/permissions.ts`) gives a token the rules it was
  made with **intersected** with the rules its owner holds now, plus the guest rules. A demoted owner shrinks the
  token on the next call; a token never holds a platform rule. The token's resolver hands the kernel the owner and
  the rules, never a caller, so it cannot hand out more.
- **It is never a fresh login.** Its context has `authTime: 0` and no `amr`. It cannot hold a rule with a
  `stepUp` tier, and `isAuth` refuses it: account security, keys, tokens and money stay session-only (a token that
  arrives beside a session cookie is still refused, and never demoted to the session behind it).
- **The Account group is the one door into the account.** `read:Account` and `write:Account` (each `userId: $caller.id`, never
  held by a key) open ten routes: the owner's profile (`GET`, `PUT`, `PATCH /account`), their sessions list and one session,
  the export status, both email doors (cancel and resend), the verification resend, and `GET /account/consultations`. Each
  reads the id off the token's context, so an administrator's token still sees only its own rows. A token sees no `current`
  session, and its `abilities` are its own rules and `activity` carries no idle clock. Login, logout, password, second factor, OAuth links,
  the export request and file, deletion and every key and token route stay on `isAuth`.
- **Its activity is its own.** A use stamps the token's `lastUsedAt`, never the owner's activity, and a revoked or
  expired token is a counter and a log line naming its public id, not a stored audit row.
- **Its limits.** Its own request bucket (`NODE_API_KEY_RATE_LIMIT_MAX`), never refunded by the address budget,
  and it spends its owner's upload and note budgets wherever a module limits per caller. From many addresses,
  N tokens still give N buckets, as N keys do; the cap of 50 live tokens per person
  ([not strict](../modules/personal-tokens.md#limits)) bounds that.
- **It ends with the sessions.** A password change or reset, logout everywhere or an undone email change revokes
  every token made by a session the change ended (one whose epoch is older than the one the change stored, or has none), and mails the owner the list.

## Read next

- [security](./security.md): the hub this page belongs to.
