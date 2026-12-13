---
type: concept
audience: [developer]
---

# antibot

The human-challenge port, and the endpoint that tells a frontend which provider is active.

::: tip At a glance
**Owns** — rung 3 of the anti-automation ladder: the two endpoints
a frontend uses: `antibot` on `GET /config` (which provider is active) and `GET /antibot/challenge`
(the work a self-hosted provider issues). The human-challenge port is infrastructure's, shared with the challenge middleware.
**Depends on** — nothing, and nothing depends on it. `account` and `tasks` reach
`infrastructure/adapters/antibot-providers` directly, through `humanChallengeGate` — a
cross-cutting middleware, not an import of this module.
**Breaks if you change** — the wire shape of `AntibotConfig`, which the paired frontend reads to
decide whether to render a widget.
:::

## Its neighbourhood

<!-- module-graph:antibot:start -->

_Nothing reaches `antibot` and it reaches nothing — no imports either way, no events either way. Deleting it takes one folder and this page, and no other page changes._

<!-- module-graph:antibot:end -->

## The story

**Off by default, and the switch is a name rather than a boolean.** `NODE_ANTIBOT_PROVIDER`
selects an implementation from the registry in `infrastructure/adapters/antibot-providers`; the
default `none` passes every caller and publishes nothing to render. The same selection answers two
questions: what `antibot` on `GET /config` reports, and whether `humanChallengeGate` demands a token.
It is mounted unconditionally in `account/routes.ts` on `/signup`/`/reset`; on `/login` it sits behind `loginChallengeGate` instead, which
only delegates to it once the per-account failure budget rung 1 tracks, or the caller's address-block budget, is at least half spent —
never on an honest first attempt. Neither route imports this module; all of them import the adapter
and the middleware directly, which is why the neighbourhood diagram above shows no edges at all.

**A typo refuses to boot the rung rather than silently disabling it.** An unknown provider name
throws instead of falling back to `none`, on the same reasoning as `NODE_ANTIBOT_EMAIL_POLICY`: a
deployment's misspelling must not read as "protection off".

**The config endpoint always answers, on or off, and reports every rung, not just this one.**
`antibot` on `GET /config` reports `provider: "none"` with an empty parameter map rather than 404 or an
empty body, so the frontend can call it unconditionally and decide what to render from the response
alone. Its `rungs` object adds rung 1's status (`identityBudgets`, always `true`) and rung 2's
active posture (`emailPolicy` — `off`/`disposable`/`mx`), so "what is active on this deployment" has
one answer instead of three.

**The `mx` policy refuses only on evidence of "no mail", never on a failed lookup.** Per RFC 5321 §5.1,
a domain with no MX but an A or AAAA record is still a mail target. NXDOMAIN, a null MX (RFC 7505) and
no MX with no address refuse. A DNS timeout or SERVFAIL allows, with a warning in the log: unknown is
not refusal. The resolver stays at one try and two seconds.

**The challenge endpoint answers only for a provider that issues one.** `GET /antibot/challenge`
returns the work a self-hosted provider (`altcha`) hands its widget. For `none` and for
vendor-hosted ones (`turnstile`) there is nothing to fetch, so it answers `404`
`ANTIBOT_NO_CHALLENGE`: a truthful answer about the deployment, not a fault.

**A provider that cannot answer is a refusal, never a pass.** A non-200, a timeout or a malformed
body from the vendor all resolve to `refused`. The alternative — failing open when the vendor is
down — would make an outage at Cloudflare into an open door here.

A failed human check is not a 401: it answers 403 `ANTIBOT_VERIFICATION_FAILED`, so no client reads it as a logout. See [401 or 403](../understand/security-decisions.md#_401-or-403-and-why-the-guards-agree).

## Choosing a provider

Three implementations ship in the registry: `none`, `turnstile` (vendor-hosted, documented as an
example rather than a recommendation) and `altcha` (self-hosted proof-of-work). Adding another is
one file and one line in the registry.

| Provider                                       | Licence / cost                 | What it costs you                                                                 |
| ---------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------- |
| `none` (default)                               | —                              | nothing; no challenge is asked                                                    |
| Cloudflare Turnstile                           | free, proprietary service      | a third-party script in your pages, and the data-protection question that follows |
| hCaptcha                                       | free tier, proprietary service | same, with a different vendor                                                     |
| [ALTCHA](https://github.com/altcha-org/altcha) | MIT, self-hosted               | you run it; proof-of-work, no third party, no vendor script                       |
| [Cap](https://github.com/tiagozip/cap)         | Apache-2.0, self-hosted        | same shape as ALTCHA, younger project                                             |
| mCaptcha                                       | AGPL, self-hosted              | a separate Rust service to operate                                                |

**Proof-of-work belongs behind this port, not beside it.** A hand-rolled hashcash protocol would
mean a challenge format, a difficulty dial, a single-use store and a browser solver, all
maintained here. ALTCHA and Cap already ship that protocol together with the widget that solves
it, under permissive licences and with no third-party service involved. `altcha` is the no-vendor
option wired in (`altcha-lib`, tuned by `NODE_ANTIBOT_ALTCHA_SECRET` and `NODE_ANTIBOT_ALTCHA_COST`);
another one arrives as another entry in the registry, not as a second seam.

## ALTCHA: verify first, claim after

A solved ALTCHA challenge may be spent once. The order matters: the id is read from the payload
before anyone has checked its signature, so a claim made first would let an unsigned payload with a
random id write a record, one per request, into memory and into Redis.

```mermaid
sequenceDiagram
    participant W as Widget payload
    participant S as altcha-store
    participant L as altcha-lib verify
    W->>S: isSpent(id) - read only
    S-->>W: spent, so refused (nothing verified, nothing written)
    W->>L: verify(payload), no store
    L-->>W: verified or not
    W->>S: claim(id) - only after verified
    S-->>W: first caller wins, any other is refused
```

A payload that carries no id cannot be made single-use, so it is refused. The in-process record is
a Map swept from its front (every record lives the same time, so insertion order is expiry order);
Redis `SET NX` widens the claim across workers when it is reachable.

## Loading its challenge

No third-party font, script or image is loaded by the app shell; Cloudflare Turnstile loads on a
form, and only when it is the configured human check. The sweep is a table, not a test: a new
`localStorage` key or header belongs in it in the same change; a new backend cookie is a row in
`shared/rules/cookies.generated.yaml`. The frontend shows the same
inventory to the visitor on its privacy page (`#cookies`), rendered from one list in code, with its
purpose and lifetime cells translated.

None of this is hand-kept. [Package Dependencies](../reference/package-dependencies.md) derives who
imports what straight from the source tree, and a module that owns one gets a `## Libraries`
section on its own page — why this library, what was rejected — the same shape
[`antibot`](../modules/antibot.md#choosing-a-provider) already uses to justify its provider choice.

## An empty barrel

A module with nothing to publish yet still gets a barrel, just an empty one: `antibot` is the case.

## Login's conditional challenge

Login carries a **conditional** form of rung 3 rather than the unconditional one signup, reset and
contact use: `loginChallengeGate` delegates to `humanChallengeGate` only once `credentialLimiters`'
identity budget is at least half spent.

So an honest first try never sees a challenge, and a credential-stuffing run meets one before it
exhausts the budget rung 1 already bounds. That is the whole design goal of this family stated in
one rule: **put the cost on the behaviour, not on the person.**

## What the frontend reads

The ladder's switches (the provider, whether a challenge is on) are read from `antibot` on `GET /config`, so the frontend knows whether to render a challenge at all. `NODE_ANTIBOT_PROVIDER=altcha` is the self-hosted provider, for a deployment that wants no third party at all; see [Choosing a provider](#choosing-a-provider). See [Automation and abuse](../understand/defences/automation-and-abuse.md).

## Read next

- [Modules overview](./start.md) — the whole context map
- [account](./account.md) — mounts the gate on `/signup` and `/reset`
- tasks — mounts the gate on `/contact`
- [Security](../understand/security.md) — the rate-limit budgets this rung sits behind
- [Web attack defences](../understand/defences/automation-and-abuse.md#the-ladder) — the whole ladder, and what each rung buys
