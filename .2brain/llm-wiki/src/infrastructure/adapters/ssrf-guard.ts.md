---
source: src/infrastructure/adapters/ssrf-guard.ts
source_sha256: 88fcc777041b245212e78d587756e460468a8fff16dc146ef25ab9ba5f383050
context_sha256: 003d949a3dd1e487a785430d6bc3a9ce111b261d5014686a0dd6f96d1b939923
generated_at: 2026-12-24T23:42:53.085761+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/ssrf-guard.ts

## Purpose
SSRF guard for outbound requests the server makes on behalf of a person-supplied URL (today: outbound webhooks and avatar re-hosting). It resolves DNS, then validates every resolved address, then pins the connection to the validated address. This closes the DNS-rebinding TOCTOU, where a second lookup could answer differently. It lives in infrastructure rather than `domain/` because it does DNS I/O. Range rationale, the role of the `ipaddr.js` package, and what is left to callers (redirects, timeouts) are documented in `docs/understand/defences/ssrf.md`.

## Key elements
- `SsrfRefusalReason`: union of refusal causes: `invalid-url`, `insecure-scheme`, `credentials-in-url`, `dns-resolution-failed`, `unsafe-address`, `unsafe-port`. Callers and tests can branch on it.
- `SsrfRefusedError`: `Error` subclass carrying a `reason` field.
- `SafeOutboundTarget`: result shape with `hostname` (brackets stripped), `resolvedAddress` (the single validated address) and `lookup`. Pass `lookup` to `https.request` so the connection uses the validated address instead of re-resolving.
- `resolveSafeOutboundTarget`: main entry point. It parses the URL, resolves all addresses, validates them and returns a pinned `SafeOutboundTarget`. Every refusal is a promise rejection, never a synchronous throw. It takes an optional `signal` for the caller's total time budget. Its body is cut off in the visible source, so the exact exemption and port-check wiring is not described here.
- `parseOutboundUrl` (internal): runs the no-I/O checks first. It rejects unparseable URLs, non-`https:` schemes and URLs with embedded credentials. The WHATWG `URL` parser normalizes decimal, octal and hex IPv4 literals to dotted-decimal before the address check.
- `isPortAllowed` (internal): allows 443 (also the default when no port is given) plus ports listed in `NODE_OUTBOUND_ALLOWED_PORTS` from `outboundConfig()`.
- `isAddressUnsafe` (internal): allowlist check. Only the `ipaddr.js` package's `unicast` range is considered safe. IPv4-mapped IPv6 is unwrapped via `ipaddr.process`. The IPv4-compatible block `::/96` is refused explicitly by CIDR. Non-IP strings are refused (fail closed).
- `resolveAllAddresses` (internal): a literal IP resolves to itself. A name is looked up with `resolve4` and `resolve6` through `Promise.allSettled`, so a failure on one record type doesn't hide the other. It rejects with `dns-resolution-failed` only if neither returns addresses.
- `rejectOnAbort` and `abortReason` (internal): race the DNS lookup against an `AbortSignal`, because `resolve4`/`resolve6` take no signal.
- `buildPinnedLookup` (internal): returns a `lookup` function that ignores the hostname and always answers with the validated address. It handles both the `{ all: true }` array callback and the single-address callback.

## Relationships
- `src/infrastructure/adapters/ssrf-exemptions.ts` (`isSsrfExemptOrigin`) and `src/infrastructure/adapters/config.ts` (`outboundConfig`) are imported. The config supplies the allowed-ports list. The exemptions module covers only the address check, never the scheme or credentials rules.
- `src/infrastructure/adapters/pinned-https.ts` is a neighbor in the adapters folder. It presumably consumes the `lookup` pin, though the visible source doesn't show it.
- `src/modules/webhooks/services/subscriptions.ts` and `src/modules/webhooks/transport/webhook-delivery.ts` are neighbors in the webhooks module, matching the "outbound webhook" caller named in the docblock. The visible source doesn't show how either uses the guard.
- `docs/understand/defences/ssrf.md` is the authoritative write-up of the defence.
- Tests: `tests/unit/infrastructure/adapters/ssrf-guard.test.ts` (unit), `tests/fuzz/ssrf-guard.fuzz.test.ts` (fuzz), `tests/cross-cutting/ssrf-conformance.test.ts` (cross-cutting), plus `tests/unit/infrastructure/adapters/pinned-https.test.ts` and `tests/unit/infrastructure/adapters/remote-image.test.ts`.

## Notes
- The checks fail closed. A single unsafe address in a multi-answer DNS response refuses the whole hostname.
- The scheme and credentials rules have no development or demo-host exemption.
- The `abortReason` helper uses duck typing on `name` and `message` instead of `instanceof Error`. Under Jest's VM sandbox, the `DOMException` from `AbortSignal.timeout` is a cross-realm object that fails `instanceof`.
- Redirects and timeouts are deliberately left to the caller, per the module docblock.
