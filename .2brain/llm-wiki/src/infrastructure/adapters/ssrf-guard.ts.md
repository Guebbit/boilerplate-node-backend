---
source: src/infrastructure/adapters/ssrf-guard.ts
generated_at: 2026-12-14T10:36:59.240312+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/ssrf-guard.ts

## Purpose
SSRF guard for outbound requests this server makes on someone else's behalf (currently outbound webhooks and avatar re-hosting). It resolves the hostname, validates every resolved address, then pins the connection to the validated address. This closes the DNS-rebinding TOCTOU window, where a second lookup could return a different answer. It lives in infrastructure rather than `domain/` because it does DNS I/O. The ranges refused, the role of the `ipaddr.js` library, and what is left to callers (redirects, timeouts) are documented in `docs/understand/defences/ssrf.md`.

## Key elements
- **`SsrfRefusalReason`**: union of refusal codes: `invalid-url`, `insecure-scheme`, `credentials-in-url`, `dns-resolution-failed`, `unsafe-address`, `unsafe-port`. Callers and tests branch on it.
- **`SsrfRefusedError`**: `Error` subclass carrying a readonly `reason`.
- **`SafeOutboundTarget`**: result shape with `hostname` (brackets stripped, for logging), `resolvedAddress`, and a `lookup` function (`LookupFunction`) to pass to `https.request` so the connection uses the validated address.
- **`resolveSafeOutboundTarget`**: the main entry point. It resolves a URL, validates every address and returns a pinned `SafeOutboundTarget`. It fails closed, so any unsafe address refuses the whole hostname. Every refusal is a rejected promise, never a synchronous throw. It takes an optional `signal` for the caller's total time budget. Its body is cut off in the source I was given, so see the file for the full flow.
- **`parseOutboundUrl`** (internal): the no-I/O checks. It rejects unparseable URLs, non-`https:` schemes, and embedded username/password.
- **`isPortAllowed`** (internal): allows 443 (including an omitted port) plus ports listed in `outboundConfig().NODE_OUTBOUND_ALLOWED_PORTS`.
- **`isAddressUnsafe`** (internal): an allowlist check. It refuses non-IP strings, the `::/96` IPv4-compatible block (which the `ipaddr.js` library reads as unicast), and anything whose `ipaddr.process(...).range()` is not `unicast`. `process` unwraps IPv4-mapped IPv6.
- **`resolveAllAddresses`** (internal): returns a literal IP as itself. For names it runs `resolve4` and `resolve6` via `Promise.allSettled`, so a v4-only or v6-only host still works. It throws `dns-resolution-failed` if neither returns anything. It races the lookup against the signal when one is given.
- **`rejectOnAbort` / `abortReason`** (internal): make DNS lookups honour the abort signal, since `resolve4`/`resolve6` take no `signal` option.
- **`buildPinnedLookup`** (internal): a `lookup` that ignores the hostname and always answers with the validated address. It handles both the `{ all: true }` array callback shape and the single-address shape.
- **`stripBrackets`** (internal): removes the `[]` that `URL.hostname` puts around IPv6 literals.

## Relationships
- **`./ssrf-exemptions`**: supplies `isSsrfExemptOrigin`, imported here. The source comments say an exemption only ever covers the address check. It never covers the scheme or credentials rules.
- **`./config`**: supplies `outboundConfig()`, which provides `NODE_OUTBOUND_ALLOWED_PORTS`.
- **`./pinned-https`**: a neighbor in the graph, with its own unit test (`pinned-https.test.ts`). Its exact link to this file is not visible in the excerpt.
- **`src/modules/webhooks/services/subscriptions.ts`** and **`src/modules/webhooks/transport/webhook-delivery.ts`**: webhook callers. The module docblock names outbound webhooks as a caller.
- **`tests/unit/infrastructure/adapters/remote-image.test.ts`**: tests the avatar re-host, the other caller named in the docblock.
- **Tests**: `ssrf-guard.test.ts` (unit), `tests/cross-cutting/ssrf-conformance.test.ts`, and `tests/fuzz/ssrf-guard.fuzz.test.ts`.
- **`docs/understand/defences/ssrf.md`**: the reference doc for the policy.

## Notes
- Validation is an allowlist (`unicast` only), so unlisted special ranges (benchmarking, NAT64, 6to4, Teredo, site-local) are refused by default.
- `new URL()` normalizes decimal, octal and hex IPv4 forms to dotted-decimal before the address check runs.
- The scheme and credentials checks have no development or demo-host exception.
- Redirects and timeouts are deliberately left to the caller, per the module docblock and the defences doc.
- `abortReason` duck-types `.name` and `.message` instead of using `instanceof Error`. Under Jest's VM sandbox, the `DOMException` from `AbortSignal.timeout` is not an instance of the test realm's `Error`.
