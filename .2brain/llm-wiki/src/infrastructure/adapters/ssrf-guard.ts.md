---
source: src/infrastructure/adapters/ssrf-guard.ts
source_sha256: 88fcc777041b245212e78d587756e460468a8fff16dc146ef25ab9ba5f383050
context_sha256: d265a92dc21a1bb3f524fbab14d5723c96f587743cedd77820f6dcf93d00bc3c
generated_at: 2026-12-29T06:04:05.974183+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/ssrf-guard.ts

## Purpose
SSRF guard for outbound requests the server makes to a URL a person supplied (e.g. outbound webhooks, avatar re-hosting). It resolves DNS, validates every resolved address, and then pins the connection to the validated address. This closes the DNS-rebinding TOCTOU window, where a second lookup could return a different answer. It lives in infrastructure rather than `domain/` because it does DNS I/O. The file's docblock points to `docs/understand/defences/ssrf.md` for the refused ranges and for what is left to callers (redirects, timeouts).

## Key elements
- **`SsrfRefusalReason`**: union of refusal causes: `invalid-url`, `insecure-scheme`, `credentials-in-url`, `dns-resolution-failed`, `unsafe-address`, `unsafe-port`.
- **`SsrfRefusedError`**: error class with a typed `reason` field, so callers and tests can branch on why a URL was refused.
- **`SafeOutboundTarget`**: the result shape.
  - `hostname`: brackets stripped for IPv6 literals.
  - `resolvedAddress`: the single address every check ran against.
  - `lookup`: a `LookupFunction` to pass as `https.request`'s `lookup` option, so Node doesn't re-resolve at connect time.
- **`parseOutboundUrl`** (internal): runs the no-I/O checks first. It parses with `new URL()`, which normalizes decimal, octal and hex IPv4 encodings to dotted-decimal. It then requires `https:` and rejects embedded username or password. Neither check has an exemption, including for the demo host.
- **`isPortAllowed`** (internal): allows 443 (also the default when no port is given) or any port in `outboundConfig().NODE_OUTBOUND_ALLOWED_PORTS`.
- **`isAddressUnsafe`** (internal): allowlist check. A non-IP string is unsafe. Otherwise the address is processed with `ipaddr.process` (which unwraps IPv4-mapped IPv6), the IPv4-compatible `::/96` block is refused explicitly, and anything whose `range()` is not `unicast` is unsafe.
- **`resolveAllAddresses`** (internal): a literal IP resolves to itself. A name is looked up with `resolve4` and `resolve6` via `Promise.allSettled`, so a v4-only or v6-only host still works. It throws `dns-resolution-failed` if neither returns anything. An optional `AbortSignal` is raced against the lookup.
- **`abortReason` / `rejectOnAbort`** (internal): turn an abort signal into a rejection, because the `node:dns/promises` resolvers take no `signal`. `abortReason` duck-types `name`/`message` instead of using `instanceof Error`, to work across Jest's VM realms.
- **`buildPinnedLookup`** (internal): returns a `lookup` that ignores the hostname and always answers with the validated address. It handles both the `{ all: true }` array callback form and the single-address form.
- **`resolveSafeOutboundTarget`**: the main entry point, referenced by the docblocks. It resolves the URL, validates every address and returns a pinned `SafeOutboundTarget`. It rejects its promise for every refusal, including parse errors, and fails closed if any resolved address is unsafe. It accepts an optional `signal` for the caller's total time budget. Its body is beyond the visible portion of the file, so the details are not documented here.

## Relationships
- **`config.ts`**: imports `outboundConfig` for the `NODE_OUTBOUND_ALLOWED_PORTS` allowlist.
- **`ssrf-exemptions.ts`**: imports `isSsrfExemptOrigin`. Per the comments, an exemption only ever covers the address check, never the scheme or credentials rules.
- **`pinned-https.ts`**: the pinned `lookup` is meant for `https.request`, and this is the likely consumer. It has a unit test (`pinned-https.test.ts`).
- **`webhooks/services/subscriptions.ts`** and **`webhooks/transport/webhook-delivery.ts`**: webhook callers, which fetch person-supplied URLs.
- **Tests**: `ssrf-guard.test.ts` (unit), `ssrf-guard.fuzz.test.ts` (fuzz), `ssrf-conformance.test.ts` (cross-cutting) and `remote-image.test.ts` (the avatar/remote-image fetch).

## Notes
- Validation is an allowlist (`unicast` only), so unlisted special-purpose ranges are refused by default.
- One unsafe address among several refuses the whole hostname.
- Redirects and timeouts are deliberately left to the caller.
- Some Stryker mutation-testing disable comments mark equivalent mutants.
