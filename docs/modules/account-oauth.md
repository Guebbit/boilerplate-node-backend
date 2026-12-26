---
type: concept
audience: [developer]
---

# OAuth

Signing in with somebody else's identity provider — the port, the CSRF handshake across the
redirect, and the outcomes a callback can have.
[Web attack defences](../understand/defences/authentication.md#federated-login)
carries the same three defences as attack rows — the `state` cookie, the server-derived URIs, and the
linking rule — naming what each one stops. This page is the mechanism behind them.

::: tip At a glance
**The shape** — `config.ts` reads the env, `state.ts` owns the CSRF cookie, `providers/` holds the
port and one file per implementation.
**Published** — nothing. Minting this application's sessions is [`account`](./account.md)'s own
business, exactly as [Sessions](./account-sessions.md) is.
**Breaks if you change** — `oauthRedirectUri`. Every provider's console has the old value
registered, and a mismatch fails the exchange, not the redirect.
:::

## The port, and why several may be live at once

A provider port, with one deliberate
difference: a deployment can offer Google **and** GitHub together, so there is no single
`NODE_*_PROVIDER` switch to pick a winner.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 32, 'rankSpacing': 44}}}%%
flowchart LR
    R["GET /account/oauth/:provider"] --> RG["providers/index.ts<br/><i>registry</i>"]
    RG --> G["google.ts"]
    RG --> H["github.ts"]
    RG --> F["fake<br/><i>a double: development doubles only</i>"]
    G --> P["OAuthProvider<br/><i>authorizeUrl · exchangeCode</i>"]
    H --> P
    F --> P
    P --> ID["OAuthIdentity<br/><i>providerId · email · emailVerified</i>"]

    classDef port fill:#ede9fe,stroke:#7c3aed,color:#111827;
    classDef impl fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef out fill:#ccfbf1,stroke:#0f766e,color:#111827;
    class P,RG port;
    class G,H,F impl;
    class ID,R out;
```

Each registry entry is a **closure re-checked on every call**, never a value computed at import: a
provider is configured when its `NODE_OAUTH_<NAME>_CLIENT_ID` / `_CLIENT_SECRET` pair is set in
the environment the process was started with (or a test override), and the registry holds no copy
of its own to go stale. An unconfigured provider resolves `undefined`
and the route answers 404 — the same "loud, never silently wrong" stance an unset
`NODE_ANTIBOT_PROVIDER` gets.

`fake` is the development doubles' stand-in (a [test double](../build/test-doubles.md), not in `src/`): no network call and no consent screen, so a Cypress spec
clicking "Continue with Google" never leaves this app. It still round-trips the real `state` cookie,
so the CSRF check gets genuine coverage rather than being skipped in the suite that exercises it
most.

## Two URLs, both server-derived

| Value                                  | Built from          | Never from            |
| -------------------------------------- | ------------------- | --------------------- |
| the redirect URI given to the provider | `NODE_URL`          | the request           |
| where the callback sends the browser   | `NODE_FRONTEND_URL` | the provider's answer |

That is the whole of the open-redirect and callback-confusion defence, and it works only because
`config.ts` is the single place both the start and the callback controller read them from.

## Registering the provider apps {#registering-the-apps}

This boilerplate owns no Google or GitHub app, so a real sign-in needs yours. Per provider:

Full detail: [OAuth registration, outcomes and endpoints](./account-oauth-flow.md#registering-the-apps).

## The CSRF handshake

A double-submit cookie, not server-side state: the value is minted and handed to the provider as
`state` in the **same response** that sets it as `__Host-oauth_state`, and the callback trusts a request
only when the two agree. No new server secret, unlike a signed token would need.

The value names the provider it was made for (`google.<random>`), and another provider's callback
refuses it with the same 400, even when cookie and query agree. With several providers, each request
must remember which one it was sent to
([RFC 9700 §4.4.2](https://www.rfc-editor.org/rfc/rfc9700#section-4.4.2)). So a provider name must
hold no dot.

- 128 bits, from `randomBytes(16)` — the same entropy every one-time token carries.
- 5 minutes: long enough to pick a Google account, short enough to bound reuse.
- `httpOnly` / `sameSite: 'lax'`, `secure` always, no `Domain`, path `/` — the `__Host-` prefix's rules,
  the same flags as `__Host-session`. The prefix is what makes the double-submit check hold: a sibling
  subdomain that can write cookies cannot plant a state, a verifier and a callback URL that match
  (login CSRF: the victim lands signed in as the attacker). Every cookie here carries it, and an
  unprefixed `oauth_state` is simply ignored.
- Cleared by **both** a successful and a failed callback.

A second cookie, `__Host-oauth_verifier`, rides beside it: the **PKCE** verifier (RFC 7636, `S256` only).
`state` defeats a forged callback; the verifier defeats a stolen authorization code, since the
code is redeemable only by whoever holds it. Same lifetime, flags and clearing points. The port's
`authorizeUrl` takes the challenge and `exchangeCode` the verifier, together with the `state` the
cookie held: the library compares it with the one the provider echoed back, so a callback with
another attempt's `state` is refused before any request leaves.

## The protocol is `openid-client`'s

The authorization URL, the code exchange, the `state` and PKCE checks and the ID-token claim checks
(issuer, audience, expiry, issue time) are the library's, in `providers/client.ts`. What stays ours
is small, and every provider call goes through it:

| Ours                               | Why                                                                                      |
| ---------------------------------- | ---------------------------------------------------------------------------------------- |
| Each provider's endpoints, written | no discovery request at login: nothing to fail, nothing to spoof                         |
| One `fetch` for every call         | a 5 s deadline, a 1 MiB body cap, a redirect is an error (`providerFetch`)               |
| GitHub's `/user`, `/user/emails`   | not OAuth: GitHub's own REST API, and a private address only shows on the second         |
| The identity mapping               | `sub` or `id` as the key, never the email; an unverified address stays marked unverified |

Google's ID token comes straight from its token endpoint over TLS, so its **signature is not
checked**: OpenID Connect Core 3.1.3.7 step 6 accepts the channel in its place, and it is the same
trust the `code` and the access token already rest on. Google's issuer is pinned to
`https://accounts.google.com`; the bare `accounts.google.com` spelling its documentation also
mentions is refused. Google's discovery document says it sends `iss` on the redirect
(RFC 9207), and the static metadata says so too (`authorization_response_iss_parameter_supported`),
so a callback with no `iss`, or another one, is refused as well. GitHub
[publishes the same](https://github.com/.well-known/oauth-authorization-server/login/oauth), with
`https://github.com/login/oauth` as its issuer, and is checked like Google. GitHub answers a failed
exchange with HTTP 200 and an `error` body, which the library reads as the failure it is.

## What else rides the round trip: `continue` and `locale`

The start route accepts two optional query params. Each is saved as a cookie beside `__Host-oauth_state`
(same 5 minutes, same flags, same clearing points) and echoed on the redirect back to the frontend.

| Param      | Cookie                  | Validated by       | Echoed on                            |
| ---------- | ----------------------- | ------------------ | ------------------------------------ |
| `continue` | `__Host-oauth_continue` | `isSameOriginPath` | the success and the 2FA redirect     |
| `locale`   | `__Host-oauth_locale`   | `isLocaleTag`      | every redirect, a failure's included |

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 32, 'rankSpacing': 44}}}%%
flowchart LR
    A["/it/login<br/><i>the visitor's page</i>"] -->|"?locale=it"| B["GET /account/oauth/:provider<br/><i>validates, saves cookie</i>"]
    B --> C["provider consent"]
    C --> D["GET .../callback<br/><i>re-validates the cookie</i>"]
    D -->|"?locale=it"| E["/oauth/callback<br/><i>redirects to /it/...</i>"]
```

`isSameOriginPath` accepts a `continue` only when it resolves to our origin and its path survives
resolution unchanged, so `//evil.example`, `/\evil.example` and dot-segment forms like
`/..//evil.example` are refused. The query and hash are kept as given (`/en/notes?page=2#top`).

Both are **validated twice**: at the start against the query, and again at the callback against
the cookie, because a cookie is client-writable. An invalid value is dropped silently, since a
browser navigation has nowhere to show a JSON error. `locale` exists because `NODE_FRONTEND_URL`
names an origin, not a page: with no `continue` target and no saved language preference, the
frontend has nothing else to tell an `/it/login` visitor from an `/en/login` one. A saved
preference on the account still wins, exactly as it does for a password login.

## Outcomes, and the one that is a security decision {#outcomes-and-the-one-that-is-a-security-decision}

Full detail: [OAuth registration, outcomes and endpoints](./account-oauth-flow.md#outcomes-and-the-one-that-is-a-security-decision).

## The endpoint surface, and how failure travels {#the-endpoint-surface-and-how-failure-travels}

Full detail: [OAuth registration, outcomes and endpoints](./account-oauth-flow.md#the-endpoint-surface-and-how-failure-travels).

## Connected accounts: seeing and removing a link {#connected-accounts}

A linked provider is a way into the account, so its owner can see and remove it. Three routes, all
for a signed-in caller, neither public:

| Route                                   | Answers                                                                |
| --------------------------------------- | ---------------------------------------------------------------------- |
| `GET /account/oauth/links`              | each linked provider and when it was connected, never its id           |
| `POST /account/oauth/links/:provider`   | starts connecting one; fresh session (sensitive tier); the consent URL |
| `DELETE /account/oauth/links/:provider` | removes the link; fresh session (sensitive tier); `404` if absent      |

Both apply only while the account's sessions have not ended since the request was let in
([credential writes](./account-sessions-cookie.md#credential-writes)): a removal answers `401`, and a
connect whose session ended during the round trip to the provider comes back as `link_expired`.

Both the connect and the removal mail the account's address (`account.sign-in-method-changed`, no link
that acts): NIST SP 800-63C-4 §3.8 says the account holder SHALL be told when a federated identifier
is added or removed, and a change made from a stolen session is otherwise silent. An account made
through a provider gets no such mail, since nothing was added to an account somebody already had.

[Undoing an email change](./account-proof-and-export.md#undo-reclaims) disconnects every provider:
its own mail lists them, and the removal mail is not sent.

There is **no guard on removing the last sign-in method**, by decision: forgot-password recovers a
passwordless account, so a lock-out here is the owner's to repair, not a state to forbid. The
password-reset confirmation mail names the providers still connected (or says none are): a reset
changes the password, not what Google or GitHub can still do, and the owner can only act on a link
they were told about.

## Two consequences worth naming

- **An OAuth-only account has no password.** `users.password` is deliberately not `required`, and
  sign-in for such an account works only through a provider — until a password reset gives it one.
  OAuth needs working mail: a password-less user's step-up is a mailed code
  ([how](./account-sessions.md#step-up-for-an-account-with-no-password)).
- **The callback applies the account's second factor.** An account with `twoFactorEnabledAt` set gets
  the same login challenge `POST /account/login` would issue, not a session: the callback redirects
  the browser to the frontend's 2FA step and the session is minted only after
  [`POST /account/login/2fa`](./account-two-factor.md). A provider is one way to prove the first
  factor, never a replacement for the second (the attack row:
  [Federated login](../understand/defences/authentication.md#federated-login)).

## Libraries

`openid-client` is `account`'s alone — see [Package Dependencies](../reference/package-dependencies.md).

| Library                     | Maintained    | What it costs you                                                                                            |
| --------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------ |
| `openid-client` (chosen)    | active, typed | ESM-only, which Jest has to transform; brings `oauth4webapi`, its one dependency                             |
| `passport` + strategies     | active        | a session-and-middleware model this app does not use, and two strategies to keep patched                     |
| hand-written token exchange | —             | what this file replaced: PKCE, state and claim checks are exactly what `CLAUDE.md` rules out writing by hand |

`services/oauth.ts` is the standing example of a flow that many ports funnel through: sign-in, sign-up and the refusal of an unlinked address are one choreography for every provider.

## The providers folder is a module-tier port

`providers/` is a **module-tier port**: the same inversion as `AuditSink` and `ImageStore`, owned
by a domain instead of by the substrate. `account/oauth/providers/` declares what an identity provider must
do (`github.ts` and `google.ts` are real; the `fake` is a test double outside `src/`), and a provider is on when its
client id and secret are set — so adding one means writing a file beside them, while the contract, the service and the
frontend hear nothing. It belongs to `account` and not to `infrastructure` for the reason the
`infrastructure` / `kernel` line already gives: the OAuth handshake is this domain's business, and a
substrate that knew what one was would be holding a business rule. The shape is shared, not
copied — `infrastructure/observability/analytics/index.ts` builds its own `NODE_ANALYTICS_PROVIDER`
seam from `createProviderRegistry` (`infrastructure/runtime/provider-registry.ts`).

## Unlinking a provider answers the account

An OAuth link is a line of the account: it is written through the account and the write answers the parent, the same shape commercetools' cart update actions and Auth0's identity unlink have. See [Write methods: POST](../understand/write-methods-post.md).

## SSRF: the avatar download

The other path where a URL from outside is fetched is the one-off download of an OAuth provider's avatar at signup (`adapters/remote-image.ts`). It is reached through the same guarded request function as webhook delivery, and every other outbound `fetch` in `src/` targets a hard-coded host. See [SSRF](../understand/defences/ssrf.md).

## Re-hosting the avatar

The avatar is re-hosted once, at OAuth signup (`adapters/remote-image.ts`): downloaded through the guarded request function and stored under the account. `rehostRemoteImage` rejects on any failure; the signup (`account/services/oauth.ts`) catches it, logs a warning and creates the account without an image. See [Image processing](../understand/image-processing.md#clearing-an-image-and-records-with-none).

## Read next

- [OAuth registration, outcomes and endpoints](./account-oauth-flow.md) — a deeper page of this module
- [`account`](./account.md) — the module this belongs to
- [Sessions](./account-sessions.md) — the session a callback mints, and `amr`
- [Two-factor authentication](./account-two-factor.md) — the second factor this path also owes
- [`users`](./users.md) — `oauthAccounts` and the unique index behind it
- [Web attack defences](../understand/defences/authentication.md#federated-login) — the same subsystem as attack rows
