---
type: concept
audience: [developer, architect]
---

# Security: machine-to-machine credentials

API keys and other non-human credentials.

## Machine-to-machine credentials

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 40, 'rankSpacing': 45}}}%%
flowchart LR
    REQ["request with a bearer token"] --> G{"starts with sk_ ?"}
    G -->|no| JWT["verify as a JWT<br/><i>a person signed in</i>"]
    G -->|yes| CR["CredentialResolver<br/><i>filled by api-keys</i>"]
    CR --> H["sha256 digest lookup<br/><i>constant-time compare</i>"]
    H --> F["owner banned?<br/><i>the only thing re-read</i>"]
    F --> OK["caller: the key's own id, the rules fixed at creation"]
```

A JWT proves a PERSON signed in; a partner integration or a webhook consumer calling back into the
API has no person behind it, and handing it a person's password would put every request in the
audit trail under that person's name while carrying their whole reach. `api-keys` is the answer: a
revocable, opaque credential a person MINTS, scoped to a subset of their own permissions.

**Format and dispatch.** `sk_<8-char prefix>_<32 bytes>`, both halves `base64url`. `getAuth`
(`kernel/middlewares/authorizations.ts`) branches on the `sk_` prefix before attempting any JWT
verification — a JWT is always base64url of `{"alg"` and so always begins `eyJ`, so the two
prefixes can never collide. `kernel/authentication.ts`'s `CredentialResolver` port is what
`api-keys` fills, the same "module fills a kernel port" shape `AuthResolver` already establishes;
unlike `AuthResolver`, an unregistered `CredentialResolver` is not an error — a build with no
`api-keys` module simply resolves nothing for an `sk_...` token, the same as a token nobody can
verify.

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

**A key can never hold a step-up permission.** `isMintable` refuses any permission that carries a
`stepUp` tier (`delete:User`, for one) with a 422 at mint time. A credential has no
`authTime`, so `requirePermission` would answer "re-authenticate" forever: the key would hold a
permission that is dead on arrival. GitHub's sudo mode likewise keeps sensitive actions to a fresh
human login.

**A do-not-retry write needs the header.** An API key holding `create:StockMovement` must send an `Idempotency-Key` on stock receipts and stock
adjustments: without it the route answers 400. See [Do-not-retry operations](./idempotency.md#do-not-retry-operations). All keys of one person share
one retry memory, so send a random id: [Which id to send](./idempotency.md#which-id).

**Tenant-scoped only.** A credential can never satisfy a platform-scope rule — `requirePermission`
refuses one outright, distinctly from a missing permission, since this repo's deployment model is a
silo (one organisation per stack) and every real use case is tenant-level.

**Which routes a credential may reach, and how that is kept honest.** Two identity guards, and a
route mounts exactly one:

| Guard                | Admits                              | For                                                                                                                                                                                                                                           |
| -------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `isAuth`             | a human session only                | routes whose subject is the CALLER'S OWN SESSION — cart, wishlist, addresses, `account/*`, and `orders`' customer routes, which narrow their reads through `callerScope(authContext)`                                                         |
| `isAuthOrCredential` | a session OR an `sk_...` credential | routes whose subject is DATA, not a session — the tenant's (`users`, `audit-logs`, `webhooks`, the write halves of `locales`) or rows the caller owns (`notes`: a key's `caller.id` is its own id, so `$caller.id` narrows to the key's rows) |

This is a split rather than one widened guard because a credential resolves to `request.caller`
with NO `authContext`, and roughly a hundred reads across the modules assume one is present — many
written `request.authContext!.id`, an assertion sound only while `isAuth` admits nothing else.
Widening `isAuth` would turn each of those into a `TypeError` and a 500 on exactly the routes where
a machine credential makes least sense. With the split, a route whose author forgets to think about
credentials gets `isAuth` and answers 401 — the direction an auth mistake should fail in.

Mount `isAuthOrCredential` only where both hold, and both are checkable rather than a matter of
taste: every guard on the route asks for a tenant-scoped rule (an owner condition is fine: it resolves
from `caller.id`, which a key has), and no controller it reaches reads `request.authContext`.
Both halves are asserted, both by `tests/cross-cutting/authenticated-controllers.test.ts`: it
reads Express's own resolved chain per route, refusing an `authContext!` read behind anything but
`isAuth` and a `requirePermission` rule scoped to the platform behind `isAuthOrCredential` (a
key gets 403 on any platform rule). A controller that starts reading `authContext`, or a route
behind the credential guard that starts asking a platform rule, fails the suite rather than
production.
`tests/cross-cutting/api-key-authentication.test.ts` drives a real credential over the real chain (admitted where its rule matches, 403 where
it does not, 401 on a session-only route), and refuses a module whose `routes.ts` mounts both identity guards.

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
key can hold (`credential: false`), so a key never reaches the step-up check there. A credential that did reach
`requireFreshAuth` would be answered **403**, never a challenge it cannot clear. That is `requireFreshAuth` alone: a rule
with its own `stepUp` tier is challenged by `requirePermission` with a **401**. A key meets that one only if its rule
gained a tier after the mint, because `isMintable` refuses such a rule.

**Lifecycle.** The plaintext is shown exactly once, in `POST /api-keys`'s response. Revoke
(`DELETE /api-keys/{id}`) is a soft state change — `revokedAt`, not a delete — so a revoked key's
audit history stays readable; revoking twice is a no-op, not a 404. A required `expiresAt` refuses
the credential past that instant with no revoke needed. `lastUsedAt` is stamped by a successful
resolve at most once a minute, fire-and-forget, so a partner integration that stopped calling can be found and cleaned up.
A revoke takes the key's access away and nothing else: a webhook it created keeps running. What it
did is listed by `GET /audit?credential=sk_…`, within the audit retention window.

## Read next

- [security](./security.md): the hub this page belongs to.
