---
type: concept
audience: [developer, architect]
---

# Security

The security tools in use and the decisions behind them; the narrower topics live in the sub-pages.

## Main security tools

| Tool                                                                                                 | Why it is here                               |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| [Helmet](https://helmetjs.github.io/)                                                                | safe default HTTP headers                    |
| [cors](https://github.com/expressjs/cors#readme)                                                     | origin allowlist and browser access control  |
| [express-rate-limit](https://express-rate-limit.mintlify.app/)                                       | basic abuse protection at the edge           |
| [jose](https://github.com/panva/jose#readme)                                                         | access and refresh token flows               |
| [cookie-parser](https://github.com/expressjs/cookie-parser#readme)                                   | cookie access in Express                     |
| [node:crypto argon2id](https://nodejs.org/api/crypto.html#cryptoargon2algorithm-parameters-callback) | password hashing (Node 24.7+, no dependency) |

## Sign-in

A build signs callers in through the sign-in modules it installs; each module's page says how (the shared secret of `admin-key`, a password login of `account`). Whatever the way, the caller sends `Authorization: Bearer <credential>` and a guarded route answers `401` without a valid one; public routes stay public.

## Where token verification happens

`getAuth` reads the bearer from `Authorization` and asks the sign-in module installed in the kernel's port (`resolveBearer`); with none installed no bearer names a live session. A bearer that names no live session gets `401` and `WWW-Authenticate: Bearer error="invalid_token"` (RFC 6750 §3.1), except on an operation whose contract says `security: []`, which answers it as a guest. Where sessions live in a cookie, a dead session cookie is cleared and the request goes on as a guest; an SSE stream answers `401`. A resolver that compares a secret does so in constant time.

## Machine-to-machine credentials

A person's sign-in proves a PERSON; a partner integration calling back into the API has no person behind it. The kernel keeps a second port for that, one opaque credential per kind (`registerCredentialResolver`): an `sk_` integration key, which acts as itself, and a `pat_` personal token, which acts as its owner. A guard names the routes each may also reach (`isAuthOrCredential` admits both, `isAuthOrOwnerToken` a session or a token). With no resolver installed for a kind, a bearer with its prefix is refused. The same rule as for sign-in holds: a second, different resolver for one kind refuses to start.

## Why the SSE endpoints authenticate by cookie

`EventSource` — the only way a browser consumes SSE — cannot set request headers, so a header-reading guard can never be satisfied by an SSE connection. The kernel's `requirePermissionViaCookie` and `requireSessionViaCookie` check a session cookie instead, and never a `?token=…` in the URL, which would land in access logs and `Referer` headers. A sign-in module that sets a session cookie supplies the cookie check.

## Database credential and key rotation

Separate secrets, separate rotation procedures, the broker's password included. None of them is automated:
each is a `mongosh` or `rabbitmqctl` command, or an env-var edit plus a deploy.

Full detail: [Database credential and key rotation](../operate/key-rotation.md#database-and-backup-credentials).

## Pseudonymised identifiers

One primitive, `pseudonymise(purpose, value)` (`src/infrastructure/security/pseudonymise.ts`), keys every hash of an identifier or a secret that must be comparable but not readable.

| Purpose       | Used for                                | Why not a bare hash                                                                                           |
| ------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `idempotency` | the request fingerprint stored for 24 h | `POST /signup` bodies carry the plaintext password; a bare SHA-256 lets a Mongo dump be guessed at hash speed |
| `rate-limit`  | the submitted-email budget key in Redis | a Redis snapshot must not hand over the user list                                                             |
| `log`         | personal fields in log lines            | see [Winston](../operate/winston.md#personal-data)                                                            |

- **Scheme:** HMAC-SHA256 under a subkey HKDF-derived (RFC 5869) from `NODE_PSEUDONYM_KEY`, one subkey per purpose, so a digest made for one purpose cannot be replayed as another's.
- **One HKDF entry point:** `deriveSubkey(root, info)` in `infrastructure/security/subkey.ts` derives and caches every subkey (this one, the at-rest AES keys in `versioned-secret.ts`, and the delivered-code MAC key) and returns an immutable `KeyObject`. Nothing else calls `hkdfSync`.
- **Standard:** EDPB Guidelines 01/2025 ¶88-89 and ¶117-118, ENISA pseudonymisation techniques (2019) §7.3, NIST SP 800-57 §5.2.
- **Rotation:** a single value, no ring. Changing it costs, once: identity rate-limit budgets reset (at most one window), log digests stop correlating across the change, and a retry with the same `Idempotency-Key` across the change answers `422` for at most 24 h.

## Security properties provided

- **Bearer transport**: the key is not auto-attached by browsers; requests must include it explicitly.
- **Constant-time comparison**: the key is checked with a constant-time compare, so response time reveals nothing about it.

## The rate-limit budgets

**The global limiter is sized for browsing.** A single-page app spends 5–15 requests rendering one
page, and a full pass of the frontend's live e2e suite issues ~150, peaking at 52 in a minute
(measured, not estimated). The default is therefore 100 requests per **minute** — the conventional
shape for a public API.

Per minute rather than per quarter-hour, for two reasons. Spread over a long window the same number
becomes a session quota an ordinary browsing session trips, and a limit a legitimate user reaches is
worse than none: the 429 lands on them and reads as the app being broken, while an attacker simply
rotates IPs. A short window also recovers — exhausting a 15-minute budget in the first two minutes
locks the user out for the remaining thirteen.

**Every budget's store carries its own prefix.** `express-rate-limit` refuses to count one request
twice in the same store (`ERR_ERL_DOUBLE_COUNT`) and tells stores apart by `store.prefix`. The
Redis and failover wrappers are plain objects, so `rateLimitStore` stamps `<namespace>:` on each.
Without it, two budgets keyed alike on one request were reported as one hit counted twice, though each counted once
in its own namespace.

**A third budget.** `uploadLimiter` guards every route that accepts an
image (`upload.single('imageUpload')`). The cost here
isn't a spam email, it's CPU: each upload feeds the `worker.image.digest` pipeline —
decode/strip-metadata/resize/re-encode via `sharp` — which runs inline when no broker is
configured, and one at a time per worker (`prefetch: 1`) when one is. Like `submissionLimiter`,
`skipSuccessfulRequests` is off: a well-formed upload is the expensive case, not a rejected one.
Default `NODE_UPLOAD_RATE_LIMIT_MAX=20` — generous enough for someone editing several
images in a row, well under the global brake. Keyed on the UPLOADER, not the address: the api-key
credential, else the signed-in account (`getAuth` has resolved one by the time an upload route runs),
else the address block. A personal token is its owner, so it spends the owner's bucket, the one their
session uses: tokens never add uploads (nor note writes). A session behind a proxy pool does not get 20
per address, and staff behind one office NAT do not share 20.

**Keyed on a credential, not an address.** With no credential resolver installed none of this runs; it is what a build with an `api-keys` module gets. `apiKeyLimiter` bounds a request authenticated via
an api-key or a personal token, keyed on the credential itself rather than the
caller's address — a partner behind one NAT is one caller, and ten partners behind one CDN are ten,
which an address-keyed budget can't tell apart. Run from inside `getAuth`'s credential branch
rather than mounted on any one route, so every route reached through `getAuth` gets it for free; it
layers on top of the address-keyed global brake. That brake runs first, before anyone is known,
and refunds a request once its response finishes if an `sk_` key resolved for it: partners sharing one
exit address (a corporate NAT, an automation service) get 120 each, and a fake `Bearer sk_` header
earns no refund, so anonymous and fake-key traffic stays at 100 per address. "Resolved" is the
test, not the status code. A personal token is never refunded: it acts for its owner, from the owner's
address, so a refund per token would give one address a fresh budget for every token it holds. Each
token has its own bucket of 120, and what stays open is said plainly: from many addresses, N tokens give
N buckets, as N keys do.

The refund is not a guarantee. Until it lands, the request counts against the address, so browsing,
signed-in staff and fake keys behind the same address can spend that address's 100 and refuse a
valid key there, with `"global"` in `details.policy`, until the window ends (up to a minute).
Requests still in flight, and requests cut off before their response finishes (the library
refunds on `finish` only), count too. The raise is `NODE_RATE_LIMIT_MAX`. Default
`NODE_API_KEY_RATE_LIMIT_MAX=120`.

**What a key over its limit costs.** Two reads per refused request (the key and its owner's ban
state, no roles), because the limiter runs after the credential is resolved; at most one stamp of
the key's `lastUsedAt` a minute; one stored audit row per
key and window (`audited: first`), the first refusal; every other refusal is an audit log line and
a count in `rate_limit_refusals_total`.
Every budget above, as declared data (`RateLimitBudget` on the owning module's manifest, or
`INFRASTRUCTURE_RATE_LIMITS` for the ones with no module) — generated by
`npm run regenerate`, checked by `tests/cross-cutting/rate-limit-budgets.test.ts`.

The numbers and wording of a budget (name, namespace, env var, default, window, bounds, audited)
are YAML: the module's `module.yaml` under `rateLimits:`, or
`shared/rules/rate-limits.yaml` for the kernel's three. `regenerate` writes a committed
`rate-limits.generated.ts` from each, so a twin backend copies the YAML. How a caller is bucketed
(`keyGenerator`), what counts as a success and what is skipped stay code, in each module's `rate-limits.ts` (the kernel's in `rate-limit.ts`).
See [shared rules](shared-rules.md#rule-data-the-twin-will-need-yaml-generated-ts):

<!-- rate-limit-budgets:start -->

| Budget                                       | Namespace               | Owner            | Env var                                    | Default | Window                      | Keyed by                                                                                                                                        | Audited          |
| -------------------------------------------- | ----------------------- | ---------------- | ------------------------------------------ | ------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Mail to one mailbox                          | `mail-recipient`        | `account`        | `NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX`       | 10      | 86400000ms                  | the recipient mailbox: lowercased, `+tag` dropped, dots dropped for Gmail, pseudonymised                                                        | yes              |
| Credential guesses — per account             | `credentials-identity`  | `account`        | `NODE_AUTH_RATE_LIMIT_MAX`                 | 10      | 900000ms                    | the submitted email or username (normalised and pseudonymised); not counted when the body names none                                            | yes              |
| Credential guesses — failing device cookie   | `credentials-device`    | `account`        | `NODE_AUTH_RATE_LIMIT_DEVICE_MAX`          | 10      | 900000ms                    | address (IPv6 /56)                                                                                                                              | yes              |
| Credential guesses — per address             | `credentials-address`   | `account`        | `NODE_AUTH_RATE_LIMIT_ADDRESS_MAX`         | 30      | 900000ms                    | address (IPv6 /56)                                                                                                                              | yes              |
| Credential guesses — per address block       | `credentials-block`     | `account`        | `NODE_AUTH_RATE_LIMIT_BLOCK_MAX`           | 100     | 900000ms                    | address block (IPv4 /24, IPv6 /48)                                                                                                              | yes              |
| Credential guesses — per signed-in account   | `credentials-signed-in` | `account`        | `NODE_AUTH_RATE_LIMIT_SIGNED_IN_MAX`       | 10      | 900000ms                    | the authenticated account                                                                                                                       | yes              |
| Password-strength checks                     | `password-check`        | `account`        | `NODE_PASSWORD_CHECK_RATE_LIMIT_MAX`       | 20      | `NODE_RATE_LIMIT_WINDOW_MS` | address (IPv6 /56)                                                                                                                              | yes              |
| Password-strength checks — per address block | `password-check-block`  | `account`        | `NODE_PASSWORD_CHECK_RATE_LIMIT_BLOCK_MAX` | 60      | `NODE_RATE_LIMIT_WINDOW_MS` | address block (IPv4 /24, IPv6 /48)                                                                                                              | yes              |
| Signups — per email                          | `signup-identity`       | `account`        | `NODE_SIGNUP_RATE_LIMIT_MAX`               | 5       | `NODE_RATE_LIMIT_WINDOW_MS` | the submitted email or username, normalised and pseudonymised (falls back to address block when absent)                                         | yes              |
| Signups — per address                        | `signup-address`        | `account`        | `NODE_SIGNUP_RATE_LIMIT_ADDRESS_MAX`       | 15      | `NODE_RATE_LIMIT_WINDOW_MS` | address (IPv6 /56)                                                                                                                              | yes              |
| Signups — per address block                  | `signup-block`          | `account`        | `NODE_SIGNUP_RATE_LIMIT_BLOCK_MAX`         | 40      | `NODE_RATE_LIMIT_WINDOW_MS` | address block (IPv4 /24, IPv6 /48)                                                                                                              | yes              |
| Password resets — per email                  | `reset-identity`        | `account`        | `NODE_RESET_RATE_LIMIT_MAX`                | 5       | `NODE_RATE_LIMIT_WINDOW_MS` | the submitted email or username, normalised and pseudonymised (falls back to address block when absent)                                         | yes              |
| Password resets — per address                | `reset-address`         | `account`        | `NODE_RESET_RATE_LIMIT_ADDRESS_MAX`        | 15      | `NODE_RATE_LIMIT_WINDOW_MS` | address (IPv6 /56)                                                                                                                              | yes              |
| Password resets — per address block          | `reset-block`           | `account`        | `NODE_RESET_RATE_LIMIT_BLOCK_MAX`          | 40      | `NODE_RATE_LIMIT_WINDOW_MS` | address block (IPv4 /24, IPv6 /48)                                                                                                              | yes              |
| MFA challenge guesses                        | `mfa-challenge`         | `account`        | `NODE_MFA_CHALLENGE_MAX`                   | 5       | 600000ms                    | the challenge string, hashed: from the body, else the OAuth continuation cookie (falls back to address block when absent)                       | yes              |
| MFA code deliveries                          | `mfa-send`              | `account`        | `NODE_MFA_SEND_MAX`                        | 3       | 600000ms                    | the challenge string, hashed: from the body, else the OAuth continuation cookie (falls back to address block when absent)                       | yes              |
| MFA code deliveries — per account            | `mfa-account-send`      | `account`        | `NODE_MFA_ACCOUNT_SEND_MAX`                | 5       | 3600000ms                   | the authenticated account                                                                                                                       | yes              |
| Note creation                                | `note-create`           | `notes`          | `NODE_NOTE_RATE_LIMIT_MAX`                 | 30      | `NODE_RATE_LIMIT_WINDOW_MS` | the api-key credential, else the authenticated account (a personal token spends its owner's; falls back to address block when neither resolved) | yes              |
| Browsing (global)                            | `global`                | `infrastructure` | `NODE_RATE_LIMIT_MAX`                      | 100     | `NODE_RATE_LIMIT_WINDOW_MS` | address (IPv6 /56)                                                                                                                              | no               |
| Api-key requests                             | `api-key`               | `infrastructure` | `NODE_API_KEY_RATE_LIMIT_MAX`              | 120     | `NODE_RATE_LIMIT_WINDOW_MS` | the api-key or personal-token credential                                                                                                        | first per window |
| Image uploads                                | `uploads`               | `infrastructure` | `NODE_UPLOAD_RATE_LIMIT_MAX`               | 20      | `NODE_RATE_LIMIT_WINDOW_MS` | the api-key credential, else the authenticated account (a personal token spends its owner's; falls back to address block when neither resolved) | yes              |

<!-- rate-limit-budgets:end -->

### Response headers

Every response that passed a budget carries it in the current IETF draft's syntax
([`draft-ietf-httpapi-ratelimit-headers`](https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/)).
One named item per budget the request went through, so a request to a limited route shows the global brake plus that route's own budget:

```
RateLimit-Policy: "global";q=100;w=60, "uploads";q=20;w=60
RateLimit: "global";a=97;w=41, "uploads";a=19;w=41
```

- The name is the budget's `namespace`, the Namespace column of the table above; `q` is the limit, `w` (in
  `RateLimit-Policy`) the window in seconds; `a` what is left, `w` (in `RateLimit`) seconds to the reset.
- A refusal (`429`) carries the same two headers plus `Retry-After`, the same number as
  `details.retryAfter` (at least one second). The refusing budget is always listed in `RateLimit`
  with `a=0` and `w` equal to `Retry-After`, and named in `details.policy`.
- We write them ourselves instead of using express-rate-limit's `draft-8` writer: that one always
  adds `pk`, a truncated unsalted hash of the caller's key (an IPv4 address for the global brake).
  `pk` identifies the caller, so no identifier of the caller is sent.
- A public cached read (`/config`) may carry another visitor's
  `"global"` numbers if a shared cache stores it. They name no one, but a client must ignore
  `RateLimit` on a response served from a cache (`Age` > 0, draft §7.3).
- The `RateLimit` / `RateLimit-Policy` fields are declared in the contract under
  `components/headers` and exposed to browsers through CORS.

### When the limits Redis is down

Counters live on the `limits` Redis ([two instances](redis-cache.md#two-redis-instances)). A security
control fails **secure** (OWASP A10:2025), so a store error must not switch a budget off, and it must
not lock every customer out either. One rule for every budget, the browsing brake included:

```mermaid
flowchart TD
    R["request reaches a budget"] --> B{"breaker open?"}
    B -- "closed, or the one probe" --> Redis["count in the limits Redis"]
    B -- "open (30 s after a failure)" --> Mem
    Redis -- "works" --> Done["count, answer 429 or let through"]
    Redis -- "store error: open the breaker" --> Mem["count in this process"]
```

- **The limit holds per worker** rather than per deployment for the length of the outage.
- **Memory:** while Redis is down the global limit keeps every address it sees in the process's
  memory, for up to two windows (the `MemoryStore` moves an entry from `current` to `previous`, then
  drops it), with no cap on entries: the same as a deployment with no `limits` Redis at all.
- **The breaker** (`store-breaker.ts`) is one per process. Without it an outage adds the 1 s connect
  timeout to every request on every budget. After 30 s one request probes Redis; the rest keep
  using the fallback until it answers.
- **Signal:** `rate_limit_store_fallback_total{namespace}` counts every operation served without
  Redis; an alert on it belongs to the monitoring stack. The connection logs one `error` line per
  outage (`limits-redis.ts`); each probe that finds Redis still down can add one more from the
  store's own initialisation (`rate-limit-store.ts`), so about one every 30 s while it stays down.
  The breaker is one instance for the whole process, so an outage also logs one `warn` when it
  opens (`rate-limit-store.ts`), naming the namespace whose call failed first and the cause. A
  probe that finds Redis still down does not log it again.

## Why search text is escaped before it reaches `$regex`

`$regex` with unescaped input is a remote denial of service, not a correctness nit. MongoDB
evaluates the pattern **server-side against every candidate document**, and a catastrophic
backtracking pattern costs seconds of CPU per document from a handful of characters — `(a+)+$`
against a 31-character subject takes ~45s in one engine.

Full detail: [Why search text is escaped before it reaches `$regex`](./security-decisions.md).

## Redis, RabbitMQ, media and telemetry stay plaintext

Redis, RabbitMQ and the media store are plaintext on the single host's compose network. Telemetry goes
to the operator's own endpoint, plaintext unless they set `https://`. Each has its own reason.

Full detail: [Redis, RabbitMQ, media and telemetry stay plaintext](./security-decisions.md).

## One broker user, with no administrator tag

The production broker has one user, the app's: not `guest`, and not an administrator.

Full detail: [One broker user, with no administrator tag](./security-decisions.md#one-broker-user-with-no-administrator-tag).

## One environment switch

`NODE_ENV` has two settings that matter: **development or test** (a developer's machine, CI) and
**everything else**. Everything else is strict, an unset value and `staging` included. One helper
says which, `isRelaxedEnvironment()` in `infrastructure/runtime/config.ts`, and every switch
below reads it. The failure it closes: a safety switch that turned on only for the exact word

Full detail: [One environment switch](./security-decisions.md).

## `trust proxy`, and the two ways to get it wrong

Everything that identifies a caller by address — the rate limiter's bucket key, the audit log's
`ip` — reads `request.ip`. Behind a proxy that is the **proxy's** address unless Express is told
otherwise, and both failure modes are silent.

Full detail: [`trust proxy`, and the two ways to get it wrong](./security-decisions.md).

## 401 or 403, and why the guards agree

The distinction is the client's next move, not a shade of politeness.

Full detail: [401 or 403, and why the guards agree](./security-decisions.md).

## Reporting a vulnerability

Three layers, each reaching a different finder:

| Layer                                  | Reaches                              | Where                                                       |
| -------------------------------------- | ------------------------------------ | ----------------------------------------------------------- |
| GitHub private vulnerability reporting | someone browsing the repo            | repo Settings → Security (a maintainer toggle, outside git) |
| A security policy file                 | the repo's Security tab              | repo root                                                   |
| `/.well-known/security.txt` (RFC 9116) | someone probing a running deployment | `src/app/system-routes.ts`                                  |

Layer 3 is an Express route, not a static file: `express.static` runs with `dotfiles: 'ignore'`,
which 404s every `.well-known` path, and that option is a defence worth keeping.

It is **off by default**, so a fork never publishes the author's contact:

| Variable                   | Meaning                                                 |
| -------------------------- | ------------------------------------------------------- |
| `NODE_SECURITY_CONTACT`    | required to publish; a GitHub advisory URL or `mailto:` |
| `NODE_SECURITY_EXPIRES`    | required to publish; ISO 8601 date                      |
| `NODE_SECURITY_POLICY_URL` | optional `Policy:` link                                 |

`Expires` is a renewal duty. It is a fixed date on purpose: a rolling one always looks fresh and
so says nothing. Once it passes the route answers 404 (RFC 9116 §2.5.5: an expired file should not be
trusted), judged on every request rather than at boot. Not published: PGP `Encryption:` and
signatures.

```mermaid
flowchart LR
    R[GET /.well-known/security.txt] --> C{contact + Expires still ahead?}
    C -- yes --> T[200 text/plain]
    C -- no --> N[404 problem+json]
```

## Strategy

Security concerns should happen **before** business logic reaches deep layers.
That is why auth, headers, origin checks, and rate limiting stay near routes and middlewares.

## External references

- [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)
- [OWASP JWT Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)

## Read next

- [Request Flow](request-flow.md)
- [Winston & Audit Logs](../operate/winston.md)
- [API overview](../build/api-contracts.md#rest-patterns-used-here)
- [Data Protection](data-protection.md) — what personal data this stores, under what
  lawful basis, and the subject-request and breach runbooks
