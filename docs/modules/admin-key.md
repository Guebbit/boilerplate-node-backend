---
type: concept
audience: [developer]
---

# admin-key

One shared key in the environment, accepted as a bearer token. The empty tier's only way to sign in.

::: tip At a glance
**Owns** — `NODE_ADMIN_KEY`, and the one sign-in it installs: a bearer token equal to the key is the deployment's admin.
**Depends on** — nothing, and nothing depends on it.
**Breaks if you change** — nothing outside it; `kernel/authentication.ts` is the port it fills.
:::

## What it does

With `NODE_ADMIN_KEY` set, a request that sends `Authorization: Bearer <the key>` is the admin of the
one site: every rule of a role named `admin` holds, no second factor is asked, and the same fixed id
owns whatever the key writes. Without the key the module does nothing, nobody can sign in, and every
guarded route answers 401 (public routes stay public).

The key is a secret of at least 32 bytes (`openssl rand -hex 32`); boot refuses a shorter one. It is
compared in constant time. There is no cookie, no refresh, no sign-out and no lockout.

## Why a server-side key, used by hand, is acceptable here

- **What it is for:** a person's own calls, by hand with `curl` or their own script. No shipped
  script uses an operator's production key: the dependency drill makes its own
  (`docker/dependency-drill.sh`), and the demo profile makes a new one on each start
  (`scenarios/run-server.ts`). The key screen ships only in dev and e2e builds, so in production the
  key is never in a browser.
- **ASVS 13.2.1 deviation:** one unchanging, shared, privileged key, accepted on a tier with no
  accounts.
- **The secret:** at least 32 bytes (`openssl rand -hex 32`), bearer only, compared in constant time.
- **No expiry, server-side sign-out or listing:** rotating the key ends every use at once. The
  dev/e2e key screen signs out by forgetting the key in its tab (`Logout`).
- **No concurrency limit:** one key is one identity.
- **Step-up:** a recency step-up passes, because each request re-proves the secret (`authTime` is
  now). A step-up that asks for a method, such as a one-time code, refuses the key (`amr: ['pwd']`).
- **ASVS 6.3.3, no second factor:** a deployed website never takes the key in a browser. The points
  above and below are the mitigating controls.
- **ASVS 6.3.2, no default credential:** the key has no default, and boot refuses the
  `change-me-dev-admin-key` placeholder. The demo profile's key is random on each start unless the
  shell or `.env` sets one.
- **Brute force:** bounded by the key's size and the global brake (`rateLimiter`, mounted in
  `src/app.ts`). A wrong key answers 401 and locks nothing, so there is no lockout to abuse.
- **Accounts:** core replaces the key with accounts.

## One sign-in module only

The kernel keeps one sign-in. A second, different one refuses to start with
`two sign-in modules installed`, so a fork that adds real accounts removes this module first, or
leaves `NODE_ADMIN_KEY` unset. Without that refusal the later module would silently replace the
first, and a shared key could take the place of accounts.

## Its neighbourhood

<!-- module-graph:admin-key:start -->

_Nothing reaches `admin-key` and it reaches nothing — no imports either way, no events either way. Deleting it takes one folder and this page, and no other page changes._

<!-- module-graph:admin-key:end -->

## Routes

One route, `GET /admin-key`: 204 when the bearer is the key, 401 for any other token or none. It
reads and changes nothing, and it exists so the frontend can check a typed key before it keeps it.
Besides that, the module answers the question "who is this bearer?" for every other module's guard.

## Personal data

None: the key is one shared secret, not a person. The rows it writes are owned by the fixed admin id.

## Mails

This module sends none.

## The frontend half

The frontend module of the same name shows one field in dev and e2e builds only, keeps the key in
`sessionStorage` for the tab and sends it as the bearer. It checks a typed key with `GET /admin-key`
before keeping it. A production frontend build has no key screen: there the key is used by hand, with
`curl` or a script of your own.

## Read next

- [Modules](../understand/modules.md) — what a module is.
- [notes](./notes.md) — the one domain the empty tier carries.
