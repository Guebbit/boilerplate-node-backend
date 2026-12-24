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
