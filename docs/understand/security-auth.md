---
type: concept
audience: [developer, architect]
---

# Security: authentication

How a request is authenticated and where a token is verified.

Owned by the `account` module (and `api-keys` for the machine credentials): the page goes with them.

```mermaid
flowchart LR
    A[Login\nPOST /account/login] --> B[Access token in response]
    A --> C[Refresh token in\nHttpOnly __Host-session cookie]
    B --> D[Protected API call\nAuthorization Bearer]
    D --> E{Access token valid?}
    E -- Yes --> F[Controller executes]
    E -- No (401) --> G[POST /account/refresh\nwith __Host-session cookie]
    G --> H{Refresh JWT valid\nand stored in DB?}
    H -- Yes --> I[New access token]
    I --> D
    H -- No --> J[401 Unauthorized]
```

_The diagram shows the `jwt` session mode only; the `cookie` mode is in [Two ways to stay signed in](sessions.md)._

## Auth architecture (current backend pattern)

A deployment runs one of two session modes, picked by `NODE_SESSION_MODE` and explained in
[Two ways to stay signed in](sessions.md). The default, `jwt`, is a **split-token model**:

- **Access token**: short-lived JWT returned by `POST /account/login` and sent on API calls in the `Authorization` header with the Bearer scheme.
- **Refresh token**: longer-lived JWT stored in the HTTP-only `__Host-session` cookie. It mints a new access token (`POST /account/refresh`); logout, the SSE stream and the provider-connect callback (`GET /account/oauth/:provider/callback`) read it too; every other route takes the access token.

This keeps normal authenticated requests explicit (client-attached Bearer token), while keeping the refresh token out of JavaScript access (HTTP-only cookie).

In `cookie` mode there is one credential, a random session id kept hashed in the database: an HttpOnly `__Host-session` cookie for a browser, or a `ses_…` Bearer for a client without a cookie jar. Because a cookie rides along on requests the user never meant to make, every state-changing request it authenticates is refused 403 when it names a foreign `Origin` (`getAuth`). A request that names no `Origin` at all passes: curl and a health check are not a browser's cross-origin call.

## Where token verification happens

- **Access token verification**: `getAuth` middleware reads the Bearer token from `Authorization` and verifies JWT signature/expiry with `verifyAccessToken`.
- **Refresh token verification**: `createAccessToken` calls `verifyRefreshWithRow`, which checks both:
    1. JWT signature/expiry with the refresh secret.
    2. a live row in the `sessions` collection, to reject revoked/unknown refresh tokens.

If access-token verification fails, the route returns `401` — a protected one and a public one alike (see [A bad bearer on a public page](#a-bad-bearer-on-a-public-page)). The client can then call refresh and retry with the new access token.

### A bad bearer on a public page

A bearer is a credential the client chose to present, so a bad one is told so, never quietly
served as a guest (RFC 6750 §3.1; the same rule `sk_` keys already had). `getAuth` answers a
bearer that names no live session — bad signature, expired, revoked, a user who no longer exists —
with `401` and `WWW-Authenticate: Bearer error="invalid_token"`, and an idle staff session with
`401 SESSION_IDLE`. On `invalid_token` the client refreshes and retries as the same person; if the refresh fails
it falls back to a guest by itself. On `SESSION_IDLE` it tells the user and carries on as a guest.

| Request                                                                              | Answer                                                                                       |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| No credential at all                                                                 | a guest, as ever                                                                             |
| A cookie that names no session, or an account that may no longer act (`cookie` mode) | a guest; the credential cookie is cleared, the `__Host-isAuth` hint is left for the frontend |
| A bad bearer on an operation that accepts a sign-in                                  | `401 invalid_token` (`SESSION_IDLE` when idle)                                               |
| A bad bearer on an operation whose contract says `security: []`                      | answered as if it were absent                                                                |

The exemption is read from the contract, not listed by hand: the generated `OPERATION_ROUTES`
carries `securityOpenMethods` per path, and `getAuth` matches method and path against it. A new
open operation is exempt the moment its contract says `security: []`. A request that matches no
contract operation is not exempt. A 401 is never cached: `getAuth` runs before any cache layer, and so its dead-cookie clear
never reaches a shared cache (`setCache` answers a response that sets a cookie `private, no-cache`).
Tested in `tests/cross-cutting/stale-bearer-on-open-operations.test.ts`.

**A failure while resolving a token is not "invalid credentials".** `getAuth` tells a _miss_ from a
_fault_ (`kernel/middlewares/authorizations.ts`, `infrastructure/http/errors.ts#isInfrastructureError`).
Only a miss is a `401`: a bad signature, an expired token, a user who no longer exists. A
resolver that **rejects** — a Mongo/Redis connection failure, or anything nobody anticipated — is
forwarded to the global error handler, which logs it and answers `503` with `Retry-After` for an
outage and `500` for the rest. The same holds for an `sk_` key. A build with no `account` module has no
sessions, so every bearer there is a miss. RFC 9110 §15.5.2 vs §15.6.4 — telling a client its
credentials are wrong when the server is the one that is broken is a lie the client acts on, logging
out a session that was never invalid.

## Login → auth → refresh request flow

The `jwt` mode flow. `cookie` mode has no refresh step: the cookie authenticates every request, and the diagram is on [its own page](sessions.md#cookie-mode-one-random-id).

1. User logs in (`POST /account/login`).
2. Server returns a short-lived access token and sets the `__Host-session` refresh cookie.
3. Client calls protected APIs with the Bearer token in `Authorization`.
4. If access token is expired/invalid, API responds `401 Unauthorized`.
5. Client calls `POST /account/refresh`; browser sends the `__Host-session` cookie automatically.
6. Server validates refresh token signature **and** DB presence, then returns a new access token.
7. Client retries protected request with the new access token.

## Credential budgets and what a refused credential leaves behind

The shared [security page](./security.md) describes the limiter every build has. These are the budgets and records that exist because `account` and `api-keys` are installed.

### What a refused credential leaves behind

A bad credential is recorded one of two ways, by whether somebody could have sent it by accident.

- **An attack** — a forged signature, a malformed value, a revoked `sk_` key — is a stored audit row, a log line and a `security_events_total` count. A revoked key's row names the key (`actorCredentialId`, the public `sk_` + 8 characters), since its secret was right.
- **Everything else** — an expired, revoked or idle session, an expired key, a key whose owner is banned (`suspended`), a revoked or expired personal token (its owner revokes their own as routine, and anyone could fill the trail with one), or no credential at all on a protected route — is a structured log line (`security.unauthorized`, with the reason, route, method and address, never the token) and, for a stale one, an `auth_stale_credentials_total` count. No row. The line of a banned owner's key says which key it was, and a token's line says its public `pat_` + 8 characters; it comes back when the ban is lifted, so it is not an attack. A session whose account may no longer act is the same kind of line, with the reason `nobody` (`not_authenticated` on a stream opened by cookie), and is not counted.

So the operator's incident feed does not list 401s: a signed-in person's expired tab and an anonymous
`GET` are routine, and a row each would be a write any caller chooses to make. Find them in the
audit log stream (`log_type: audit`, `event.name: security.unauthorized`).
See [Audit events](../operate/winston.md#audit-events).

Full detail: [Where token verification happens](./security-auth.md).

### The credential budgets

**Credential endpoints get their own, much smaller budget.** Applied to `POST /account/login`, the
global generosity is a hundred password guesses a minute from one address. Worse, a shared bucket
means an attacker's guesses and a real user's page views spend the same allowance, so raising the
global limit for legitimate traffic silently raises the guessing rate too. The separate limiter is
mounted per route, so browsing never consumes it and a locked-out guesser can still read the
catalogue.

`skipSuccessfulRequests` is on: a user who signs in correctly has spent nothing, so a shared address
(an office, a school, CGNAT) does not lock its own users out for succeeding. Only failures count,
which is exactly the signal worth limiting.

The test suites raise the budgets — the global one to 100000 and each auth budget to 10000 — see `tests/support/setup-environment.ts`.

**The last two are keyed on a credential, not an address.** `mfaChallengeLimiter`
(`POST /account/login/2fa`) and `mfaSendLimiter` (`POST /account/login/2fa/send`) both bucket on a
keyed HMAC of the challenge token (`pseudonymise`) rather than the caller's IP. That is the only key that bounds guesses
against one login: an IP or account key lets a distributed attacker rotate addresses, while the
challenge is the thing being attacked. Both windows are 600s, the longer of the two challenge
tiers, so a window can never end before the challenge it bounds.

A request naming no `challenge` at all — a forged or malformed body — has nothing to hash, so it
falls back to the caller's address BLOCK instead of one shared bucket: a shared bucket would let
any two such callers exhaust the same budget, which bounds neither of them against a live
challenge.

They are two budgets and not one because they bound different costs — `NODE_MFA_CHALLENGE_MAX`
caps GUESSES, `NODE_MFA_SEND_MAX` caps outbound mail — and sharing them would let a caller who
typed three wrong codes lose the ability to be sent a right one.

Neither is the whole story, because a delivered code lives on the user document and outlives the
challenge it was sent for. Its own attempt ceiling is what closes that, and a ceiling only counts
if a miss is WRITTEN: every path that checks a code — the login challenge, the enrollment confirm,
and both removal routes — persists the spent attempt before answering, or the ceiling silently
becomes no ceiling at all.

**One more, also keyed on a credential.** `apiKeyLimiter` bounds a request authenticated via
[an api-key or a personal token](security-m2m.md#machine-to-machine-credentials), each keyed on its own credential (a token has a bucket of its own) rather than the
caller's address — a partner behind one NAT is one caller, and ten partners behind one CDN are ten,
which an address-keyed budget can't tell apart. Run from inside `getAuth`'s credential branch
rather than mounted on any one route, so every route reached through `getAuth` gets it for free; it
layers on top of the address-keyed global brake. That brake runs first, before anyone is known,
and refunds a request once its response finishes if an API key resolved for it (a personal token gets no refund): partners sharing one
exit address (a corporate NAT, an automation service) get 120 each, and a fake `Bearer sk_` header
earns no refund, so anonymous and fake-key traffic stays at 100 per address. "Resolved" is the
test, not the status code.

**What a key over its limit costs.** Two reads per refused request (the key and its owner), because the limiter runs after the credential is resolved; at most one stamp of
the key's `lastUsedAt` a minute; one stored audit row per
key or token and window (`audited: first`), the first refusal; every other refusal is an audit log line and
a count in `rate_limit_refusals_total`. The credential budgets above store every refusal.

### Identity- and block-keyed budgets — signup, password reset, the contact form

A residential-proxy pool costs about $20 for millions of addresses, and a single IPv6 customer is
allocated 18 quintillion of them. A budget keyed on one address bounds almost nothing against
either — which mattered nowhere more than the three routes above whose abuse is a well-formed
request repeated, not a failed one.

**`signupLimiters` and `resetRequestLimiters` replace `credentialLimiters` on their routes**, not
add to it. `credentialLimiters`' `skipSuccessfulRequests` spends nothing on a successful signup
(a Sybil account) or a successful reset request (`postResetRequest` always answers 200, to avoid
revealing whether an account exists) — exactly the requests these routes exist to bound. Both are
shaped like `submissionLimiter` instead: every request spends the budget, success or failure.

**Every one of these budgets is three, not one**: identity (the submitted email, normalised
and hashed like `identityOf`), single address, and address BLOCK — an IPv4 /24, an IPv6 /48 (the single-address key masks IPv6 to the library's /56, so the block is the wider bucket on both families).
`contactLimiters` adds the same two dimensions (email and block) on top of `submissionLimiter`, which is the address one. The
block dimension also extends `credentialLimiters` itself, so login gets the same third bucket.
A dual-stack listener reports an IPv4 caller as `::ffff:a.b.c.d`, so the key is built by unmapping
FIRST (`ipKeyGenerator`) and masking the IPv4 result to its /24 after; masking before would leave
every mapped caller in a bucket of one.

Three independent buckets, not one key built from all three fields: varying any single one of
identity, address or block gets a caller a fresh budget on the other two dimensions, but never on
all three at once — which is the property that makes a proxy pool, or a pool of freshly-registered
mailboxes, cost something rather than nothing.

### Mail to one mailbox — the victim's budget

Every budget above bounds a CALLER. A mail bomb is bounded by its VICTIM: signup, password reset,
email change, both resends, a data export and the unconfirmed-account reminder can each be pointed at a
stranger's address, and `victim+1@x`, `victim+2@x`, … each look like a new address to a budget keyed on the submitted string.

**One budget on the canonical mailbox, used by every flow that mails** (`account/mail-budget.ts`):

- **Canonical:** lowercase, the `+tag` dropped, dots dropped for Gmail (and `googlemail.com` read as
  `gmail.com`) — `canonicalMailbox`. For budgets only: storage and uniqueness are untouched, since
  `a@x` and `a+shop@x` are legitimately two accounts.
- **A day, not a minute:** `NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX` (10) per 24 hours, so a slow drip is
  caught too.
- **Two doors:** a middleware where the body names the address (signup, reset), and a charge inside
  the service where the server picks the recipient (verification resend, pending-email resend, an
  email change to a new address, the unconfirmed-account reminder). Both count in one store, so one
  budget has one tally.
- **A refused charge sends nothing and saves nothing:** `429`, with `Retry-After`; an email change
  leaves `pendingEmail` as it was.
  Either door counts the refusal in `rate_limit_refusals_total` and audits it
  (`security.rate_limit_hit`), whoever asked.
- **Not canonicalised, accepted:** a catch-all domain and a sub-address separator other than `+`
  (`victim-1@x`) still read as a new mailbox, so each gets a fresh `mail-recipient` bucket. The
  address and block budgets above still bound it.

### On the wire and in an outage

A login carries the global brake plus up to four credential budgets in `RateLimit-Policy` (the per-account one is skipped on a familiar device; the device one counts only a forged or stale device cookie): `"credentials-identity";q=10;w=900`, `"credentials-address";q=30;w=900`, `"credentials-block";q=100;w=900`. After a lockout this account's later windows double (up to 7200 s), so the `w` in `RateLimit`, and `Retry-After`, can exceed the policy's `w`; they are the real wait. The doubling is in [authentication](defences/authentication.md). Login's challenge gate reads the same per-worker fallback when Redis is down, so it keeps working. A refusal's budget is always listed in `RateLimit` with `a=0` and `w` equal to `Retry-After`, and named in `details.policy`, even a mailbox budget charged by hand that has no `RateLimit-Policy` item. Cooldowns and the 2FA lock send `Retry-After` only.

### Signing-key rotation

`NODE_TOKEN_ACCESS` and `NODE_TOKEN_REFRESH` are each an ordered, comma-separated **ring** of
secrets, newest first — `account/session/config.ts`'s `getAccessTokenRing`/`getRefreshTokenRing`.

Full detail: [Signing-key rotation](../modules/account.md#signing-keys).

### The sign-in properties

- **JWT signing (HS256 + secret, key ring)**: prevents token tampering and enforces expiry
  validation; the ring above is what makes rotating the secret not a mass logout.
- **Refresh cookie flags** (`httpOnly`, `sameSite=lax`, `secure`):
    - `httpOnly` blocks JavaScript reads of the refresh token.
    - `sameSite=lax` reduces cross-site cookie sending in common CSRF scenarios.
    - `secure`, in every environment (the `__Host-` prefix requires it), limits cookie transport to HTTPS.
- **Server-side refresh-token check**: refresh is accepted only if the signed token still has a live `sessions` row, enabling revocation/logout-all behavior.
- **Single-use token entropy**: every value stored in `sessions` or `verificationtokens` — refresh sessions, password reset, email verification, account restore — carries at least 128 bits, from `randomBytes(16)` or a signed JWT. Storage is a plain sha256 digest, never the raw value, so a database dump yields nothing usable. Deliberately **not** bcrypt: there is no low-entropy secret to stretch, and a KDF would tax the refresh path every authenticated client hits on a timer.
- **Single-use tokens are spent atomically**: a token is consumed by one `deleteOne`, never by load-then-`save()`. The operation is idempotent — deleting an already-spent token matches nothing and reports `deletedCount: 0` — and that count is the _only_ thing that distinguishes the winner when the same reset link is followed twice at once. Both callers pass the earlier "does this token exist" read; exactly one sees a non-zero count and proceeds.

## Read next

- [security](./security.md): the hub this page belongs to.
