---
type: concept
audience: [developer, architect]
---

# Authorization

Proving what you may do. The most common class in modern APIs, and the one scanners are worst at:
authentication was fine, the caller is exactly who they say they are, and the check on **this
object** or **this function** was simply missing.

Two questions, and they fail differently:

| Question                | Missing it gives you                         | Where it is answered here               |
| ----------------------- | -------------------------------------------- | --------------------------------------- |
| May you call this?      | function-level holes — BFLA, forced browsing | a `requirePermission` key on the route  |
| May you touch THIS one? | object-level holes — IDOR, tenant bleed      | an owner clause compiled INTO the query |

## Object-level: whose row is it

The rule this codebase follows: **a caller's own resource is looked up scoped to their id, rather than
fetched by id and checked afterwards.** The difference matters because the second shape can leak
existence through timing and error codes even when it refuses correctly. One read still fetches by
id first, then answers the same
404 for a missing row and a row that is not the caller's, so the status code never tells them apart.

| Attack                                     | How it works                                               | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Horizontal privilege escalation            | same role, another user's data or actions                  | Same answer — a scoped read cannot return a peer's row, so there is no second check to forget.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Vertical privilege escalation              | admin endpoints reachable without the admin check          | Every write route is authenticated AND behind a `requirePermission` key unless it is listed, with a reason, in `WRITE_EXCEPTIONS` — `tests/cross-cutting/write-routes-are-guarded.test.ts`; and the key alone is not enough over a higher role, see [below](#a-rule-is-not-a-licence-over-everyone)                                                                                                                                                                                                                 |
| Broken object-property-level authorization | over-fetching on read; mass assignment on write            | Write: the strict schemas — see [Mass assignment](injection.md#into-a-path-or-a-model). Read: each module serialises through its own shape rather than returning the document.                                                                                                                                                                                                                                                                                                                                      |
| Tenant isolation failure                   | missing tenant scope on queries, shared caches, shared ids | The filter is compiled, not appended: a caller with no id produces a filter that matches NOTHING, never one that is absent — `kernel/access/query.ts#accessibleFilter`. The response cache holds only answers that do not depend on who is asking: its key is the route, its parameters and the locale (one shared `guest` bucket), and a caller whose answer would differ bypasses it — see [Data layer](data-layer.md#the-cache).                                                                                 |
| Insecure direct file access                | uploads under a public directory with predictable names    | the stored name is deterministic, `<ownerId>-<hash of the re-encoded bytes>` (`adapters/image.worker.ts#contentStem`), so another user's upload is unguessable without the owner's id and the exact bytes, and no listing exists that would make guessing unnecessary: `index: false` on the local store (`app/static-assets.ts`), a bucket website endpoint on the S3 one (Garage answers a folder with a plain 404 and sends the `Content-Type` stored from the closed set; `tests/storage/media-bucket.test.ts`) |
| GraphQL field-level authorization          | nested fields or aliases skip the top-level guard          | No surface: REST only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### The list: the row-level security equivalent

MongoDB has no row-level security (a Postgres feature, where the database refuses the rows). The same guarantee here is the owner clause in the query, and the check is from outside: with another customer's rows in the same collection, a plain `GET` of a list answers only the caller's.

| What                                           | Where it is held                                       |
| ---------------------------------------------- | ------------------------------------------------------ |
| Writes with no id (`DELETE /account/sessions`) | `OWNED_WRITE`: A acts, B's rows read back as they were |

Out of scope: rows owned by staff (a module copied from `notes` inherits a staff-only own-rows rule no sweep covers) and API keys. A leak the sweep finds is a finding, not a fix in the sweep.

## Function-level: may you call this at all

One app-wide assertion rather than a local one per module. The cross-cutting test enumerates the
**effective** route table from the mounted routers, so a route nobody wrote a suite for is still
covered, and a new module inherits the guarantee instead of opting into it.

| Attack                                     | How it works                                    | This boilerplate                                                                                                                                           |
| ------------------------------------------ | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Broken function-level authorization (BFLA) | the route exists, the middleware is missing     | The assertion above — `tests/cross-cutting/write-routes-are-guarded.test.ts`, `authorization-conformance.test.ts`                                          |
| Forced browsing                            | guessing `/admin`, `/export`, `/v1/internal`    | Same test. Routes are mounted from each module's own manifest, so the route table and the module list cannot drift — `app/routes.ts`, `kernel/registry.ts` |
| Admin functionality in client bundle       | the UI hides a button, the server still answers | The guard is on the route, and the test enumerates routes rather than UI. What the frontend renders is irrelevant to what this API accepts.                |

## A rule is not a licence over everyone

Holding the right rule answers "may you call this", and says nothing about whose thing you are
calling it on. These are the holes that remain when the rule is held, and the role is a real one.

| Attack                          | How it works                                                                               | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Staff placing orders            | an order a staff member owns can be handled by nobody below an administrator               | There is no such order: staff are customers too, and no rank sits on orders, payments, returns or parcels — holding the permission is the whole rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Staff browsing people's records | a staff member with a wide read rule pages through everyone's messages, accounts or orders | Opening someone else's record writes `admin.<resource>.viewed` naming it (`src/kernel/staff-read.ts`). A list writes nothing: a row with no target cannot say whose data was seen, and one row per page is noise. Shopify and Stripe log changes and targeted reveals, not list views. A list carries no whole record: orders, users, returns and tasks answer a `<X>ListItem` (the fields the table renders; a task shows a 160-character `messagePreview`), so the personal data is only in the audited `GET /{id}`, and that read names the person it was about (`subjectId`). Out of scope: the payments list still carries `email`, and payments has no audited detail read. |

## Trusting something the client controls

| Attack                                | How it works                                      | This boilerplate                                                                                                                                                               |
| ------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Parameter tampering                   | `role=admin` or `userId=…` in the body, trusted   | The owner is `authContext.id`, never a body field — `notes/services/crud.ts`                                                                                                   |
| Referer / origin-based access control | a spoofable header used as authorization          | No surface: no guard reads `Referer`. CORS uses the origin allowlist for what the BROWSER may read, which is not an authorization decision — `app/security.ts`                 |
| IP-based trust                        | `X-Forwarded-For` honoured from untrusted proxies | No guard is IP-based. `trust proxy` is a HOP COUNT from `NODE_TRUST_PROXY_HOPS`, never `true`, so even the rate limiter counts back from the forgeable end — `app/security.ts` |

## Bypassing the check rather than passing it

| Attack                               | How it works                                                          | This boilerplate                                                                                                                                                                                                                             |
| ------------------------------------ | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Path normalisation bypass            | `/Admin`, `/admin/`, `/admin%2f`, `/admin;x`, `..;/`, double encoding | The guard is not a path prefix match — it is middleware mounted on the route itself, so it runs whatever spelling reached the router. There is no separate "protected paths" list to disagree with the router.                               |
| HTTP verb tampering                  | `GET` guarded, `HEAD`/`PUT`/`OPTIONS` not; method-override headers    | Guards are mounted per method on each route. No method-override middleware is installed, so `X-HTTP-Method-Override` and `_method` are inert.                                                                                                |
| Time-of-check / time-of-use (TOCTOU) | the check passes, the state changes, the action runs                  | Conditional writes rather than read-then-write: `updateStatusIfIn` re-asserts the precondition INSIDE the write, so a stale read cannot land a change — `notes/repository.ts#moveFrom`. See [Business logic](business-logic.md#concurrency). |
| Confused deputy                      | an internal service trusts callers; SSRF into an admin API            | There is no internal-trust tier: the same guards run for every caller. And there is no SSRF primitive to reach one with — see [SSRF](ssrf.md).                                                                                               |
| Reverse-proxy path confusion         | proxy and app normalise paths differently                             | See [HTTP and caches](http-and-caches.md#headers-and-the-proxy) — this repo is one Node process, and the proxy's rules are the deployment's.                                                                                                 |

## Order and state

Some authorization is not about identity at all: it is about whether this transition is legal from
where the object currently is.

| Attack                               | How it works                                              | This boilerplate                                                                                                                         |
| ------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| State-machine violations             | publish an archived note, archive twice                   | `NOTE_EVENTS` names every legal move with its `from` set, so "publish an archived note" is an absent event — `notes/domain/lifecycle.ts` |
| Context-dependent authorization gaps | "owner can edit", but the owner check reads a stale value | The owner clause is compiled from the verified token at request time, not carried in the document being edited.                          |

## Read next

- [Business logic](business-logic.md) — where the state machine above actually lives
- [Data layer](data-layer.md) — the query the owner clause is compiled into
- [The API surface](api-surface.md) — the route inventory these guards are asserted against
- [Authorization (theory)](../authorization.md) — how the permission rules, sets and roles are designed
