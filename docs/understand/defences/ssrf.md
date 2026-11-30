---
type: concept
audience: [developer, architect]
---

# Server-side request forgery

The server is made to fetch a URL the attacker chose. It matters because the server sits somewhere
the attacker does not: inside the network, holding cloud credentials, past the firewall. SSRF is
rarely the goal — it is the pivot that turns "I can reach your website" into "I can reach your
database".

**The one thing that has to be true:** a caller's value ends up in the URL an outbound request is
made to. Everything else is variation.

This backend has two paths where that is true — outbound [webhooks](../../modules/webhooks.md),
which POST to a URL the subscriber registered, and the one-off download of an OAuth provider's
avatar at signup (`adapters/remote-image.ts`) — and one guard built for both,
`infrastructure/adapters/ssrf-guard.ts`. Both reach it through one request function,
`pinnedHttpsRequest` (`infrastructure/adapters/pinned-https.ts`): the one outbound path for a
user-supplied URL. Every other outbound `fetch` in `src/` targets a
hard-coded host. The table below is read against that split: the guarded webhook path on one side,
"no surface at all" everywhere else.

A deployment that never sends webhooks removes the module, and that one path goes with it — see
[webhooks](../../modules/webhooks.md#not-wanted-remove-the-module).

## Making the server fetch

| Attack                      | How it works                                                                            | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SSRF — basic                | a webhook URL, image import, PDF renderer or URL preview fetches what it is given       | Two shapes. Every fetch to a HARD-CODED host — the two OAuth providers' token/profile endpoints, the analytics collector (its host is the operator's `NODE_UMAMI_HOST` / `NODE_POSTHOG_HOST`, never a caller's), HIBP's breached-password range API, Cloudflare Turnstile's verify endpoint — has no caller-supplied part to steer. The exceptions are webhook delivery, whose URL is the subscriber's, and the avatar download at OAuth signup, whose URL is the provider's claim; both go through `ssrf-guard.ts` before every request (the avatar fetch follows no redirect either). |
| SSRF — blind                | the fetch happens but the response is not shown; timing or out-of-band DNS reveals it   | For the hard-coded hosts, nothing to steer. For webhooks the guard runs _before_ the request against the resolved IP, so a refused target never connects — there is no timing or out-of-band signal to read off a request that was never made.                                                                                                                                                                                                                                                                                                                                          |
| SSRF — via redirect         | an allowed URL 302s to an internal one; the validator checked the first hop only        | `webhook-delivery.ts` never follows a redirect: a 3xx is read as a failed delivery, full stop. There is no "first hop only" because there is no second hop to a validator's blind spot. The four hard-coded-host calls (both OAuth providers, HIBP, Turnstile) set `redirect: 'error'` too, and read their answers through `infrastructure/http/read-capped-body.ts`, which stops at 1 MiB instead of buffering whatever a hostile or broken host sends.                                                                                                                                |
| SSRF — DNS rebinding        | a TTL-0 record resolves publicly at check time and privately at fetch time              | The guard closes the TOCTOU window by construction: it resolves the hostname once, validates that address, then hands delivery a `lookup` pinned to it — the HTTP client is never free to resolve a second time and get a private answer.                                                                                                                                                                                                                                                                                                                                               |
| SSRF — parser confusion     | `http://allowed@evil/`, `evil#@allowed`, IPv6 forms, decimal or octal IPs               | The subscriber URL is parsed once with `URL`, and the range check runs on the resolved IP via `ipaddr.js`'s `range()`, not string matching — including the IPv4-mapped IPv6 literal (`::ffff:127.0.0.1`) a naive check waves through, which is unwrapped first.                                                                                                                                                                                                                                                                                                                         |
| Protocol smuggling via SSRF | `gopher://`, `dict://`, `file://` where the client library allows it                    | The guard requires `https:` with no exception, the dev/test demo host included, and Node's client speaks HTTP(S) only regardless.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Webhook / callback abuse    | user-registered URLs hit by the server — SSRF as a feature, and port scanning by timing | This IS the surface, and it is the one the guard is for. Private, loopback, link-local and CGNAT ranges are refused before the first request, so a subscription cannot be turned into an internal port scanner — see [The delivery path](../../modules/webhooks.md#the-delivery-path).                                                                                                                                                                                                                                                                                                  |

## Ranges refused, and why

Everything that is not public, globally routable unicast — an allowlist, not a list of bad
ranges. `ipaddr.js`'s `range()` classifies an address against the IANA special-purpose registries,
and anything but `unicast` is refused.

| Refused because                             | Examples                                                                                                                |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Internal by definition                      | RFC 1918 private, loopback, RFC 4193 unique-local, RFC 6598 carrier-grade NAT                                           |
| Link-local                                  | `169.254.0.0/16` (the cloud metadata endpoint), `fe80::/10`                                                             |
| Not a destination at all                    | unspecified, `0.0.0.0/8`, broadcast, multicast, class E `240.0.0.0/4`                                                   |
| Reserved for something else                 | benchmarking `198.18.0.0/15`, IETF `192.0.0.0/24`, documentation ranges                                                 |
| Transition forms that embed an IPv4 address | 6to4 `2002::/16`, Teredo `2001::/32`, NAT64 `64:ff9b::/96` and `64:ff9b:1::/48`, the deprecated IPv4-compatible `::/96` |
| Deprecated                                  | IPv6 site-local `fec0::/10`                                                                                             |

Ports: only 443 (the https default) and the ones listed in `NODE_OUTBOUND_ALLOWED_PORTS` are dialled, so a
URL cannot probe 22, 6379 or 5432. A registered exempt origin (the demo sink) keeps its own port only.

Why an allowlist: a list of known-bad ranges misses the ones nobody thought to list — a literal
encoding `169.254.169.254` inside a 6to4 or Teredo address reads as an ordinary global address to
a check that only knows the plain ranges. The IPv4-mapped form (`::ffff:a.b.c.d`) is the one
transition form that is unwrapped rather than refused: it is judged as the IPv4 address it carries.

## What the guard deliberately does not do

- **No redirect handling.** A 3xx must not be followed without re-running this same check on the
  `Location` header — the simplest correct answer, refuse every redirect outright, is the caller's
  job. `webhook-delivery.ts` does exactly that (see the "SSRF — via redirect" row above).
- **No timeout math.** The caller wraps the whole outbound attempt — this resolution included — in
  one `AbortSignal.timeout`, rather than this module owning a second timer that would need to stay
  in sync with the first.

## The PDF renderer, specifically

A headless browser is the classic SSRF-by-accident: hand it a URL and it will fetch anything, and
an `<img src="http://169.254.169.254/…">` inside attacker-controlled HTML does the same job.

Chromium receives HTML through `setContent`, **never a URL**, and every value the invoice template
prints goes through `<%= %>` — `src/modules/browser/services/pdf.ts`,
`src/modules/invoicing/templates/documents/invoicing.document.ejs`.

## What an SSRF primitive would reach

Listed because a guard is only as reassuring as what it protects — and because the webhook path is
constrained, not absent.

| Attack                 | How it works                                                                    | This boilerplate                                                                                                                                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloud metadata access  | credentials from `169.254.169.254` in a cloud VM without IMDSv2                 | The two external-URL paths (webhooks, the avatar download) refuse link-local addresses before it connects (above). The deployment-side belt — IMDSv2 and blocking link-local egress — is [Egress filtering and cloud metadata](../../operate/deployment-hardening.md#egress-filtering-and-cloud-metadata). |
| Internal service reach | unauthenticated admin panels, databases and brokers trusted by network position | Neither Mongo, Redis nor RabbitMQ publishes a port in the production compose file; they are reachable on the compose network and nowhere else — `compose.production.yaml`. So even a primitive would find authenticated services — see [Data layer](data-layer.md#reaching-the-store).                     |

## If you add another outbound fetch

Outbound webhooks and the OAuth avatar download fetch a URL that comes from outside, and
`infrastructure/adapters/ssrf-guard.ts` is the reference the next one should copy rather than
re-derive. The non-negotiables, all of which it already implements:

- a denylist by **resolved IP** — private, loopback, link-local and CGNAT ranges checked _after_
  DNS resolution, never against the hostname, which says nothing about where it points;
- **pin** the validated address for the actual connection, so a second DNS lookup cannot answer
  differently (the rebinding window);
- **redirects disabled** — a 3xx is a failure, not a new hop to re-validate;
- **`https:` only**, and range classification done by a library (`ipaddr.js`), not by hand.

Reuse the guard rather than writing a fresh check: the IPv6 embedding forms alone — mapped, 6to4,
Teredo — are a class of bug a hand-rolled range test gets wrong. See
[The delivery path](../../modules/webhooks.md#the-delivery-path).

## Read next

- [webhooks](../../modules/webhooks.md) — one of the two outbound paths that take an externally supplied URL (the other is the avatar download)
- [The API surface](api-surface.md) — consuming upstream APIs safely
- [Data layer](data-layer.md) — what sits behind the network boundary
- [Authorization](authorization.md#bypassing-the-check-rather-than-passing-it) — the confused-deputy row
