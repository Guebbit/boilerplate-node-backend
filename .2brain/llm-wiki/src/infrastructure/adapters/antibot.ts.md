---
source: src/infrastructure/adapters/antibot.ts
source_sha256: b5b44b42fecad3d1f508d4f7ef75be52f9825a64d0aa88670ff550d0aa891371
context_sha256: fc5b297270bdb65e8c507cbe854022169384278e1034a8298e9d5a7b332de02e
generated_at: 2026-12-14T07:39:48.010444+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot.ts

## Purpose
Rung 2 of the anti-automation ladder: decides whether an email address may proceed, based on its domain. It can refuse known disposable-inbox domains or (optionally) domains with no mail target. It is off by default, because blocklists take maintenance and aggressive ones refuse real users of legitimate forwarding services. It only answers yes/no; each caller decides what a `refused` verdict means for its endpoint.

## Key elements
- `EmailPolicy` — type `'off' | 'disposable' | 'mx'`, the postures selectable via `NODE_ANTIBOT_EMAIL_POLICY`.
- `resolveEmailPolicy()` — reads the policy fresh on each call from `antibotConfig()`. It throws on an invalid value, so a typo doesn't silently disable protection. Exported so the human-challenge module's `GET /config` entry can publish it.
- `checkEmailPolicy(email)` — the main export. It returns `Promise<RungVerdict>` (`'ok'` or `'refused'`). The flow is:
  1. Policy `off` returns `ok`.
  2. The lower-cased domain is checked against `NODE_ANTIBOT_EMAIL_ALLOWLIST`, which returns `ok`.
  3. A domain in `NODE_ANTIBOT_EMAIL_DENYLIST_EXTRA` or flagged by `isDisposableEmailDomain` (from `disposable-email-domains-js`) returns `refused`.
  4. Policy `disposable` returns `ok`.
  5. Policy `mx` returns the result of `hasMxRecord`.
- `mxResolver` (internal) — a `dns/promises` `Resolver` with a 2000 ms timeout and 1 try, so a slow nameserver can't stall a signup request.
- `hasMxRecord` (internal) — resolves `false` only on evidence of no mail: NXDOMAIN, a null MX (RFC 7505), or no MX and no A/AAAA. It never rejects.
- `hasAddressRecord` (internal) — the RFC 5321 §5.1 fallback. A domain with no MX still counts if it has an A or AAAA record.
- `isNoDataError` / `addressesOf` (internal) — separate "no such data" errors (`ENOTFOUND`, `ENODATA`) from failed lookups.

## Relationships
- `./antibot-verdict` — supplies the `RungVerdict` type returned by `checkEmailPolicy`.
- `@infrastructure/adapters/config` — `antibotConfig()` supplies `NODE_ANTIBOT_EMAIL_POLICY`, `NODE_ANTIBOT_EMAIL_ALLOWLIST` and `NODE_ANTIBOT_EMAIL_DENYLIST_EXTRA`.
- `@infrastructure/adapters/logger` — used to log warnings when an MX or address lookup fails and the address is allowed through.
- `tests/unit/infrastructure/adapters/antibot.test.ts` — the unit tests for this module.

## Notes
- DNS failures such as timeouts and SERVFAIL fail open. They are logged and treated as `true`, never as a refusal.
- An `ENODATA` from the MX lookup falls through to the A/AAAA check. `ENOTFOUND` (NXDOMAIN) refuses immediately.
- `checkEmailPolicy` calls `resolveEmailPolicy` inside a `.then`. An invalid env value therefore surfaces as a rejected promise rather than a synchronous throw, which keeps `.then`-chained callers such as `signup` safe.
- The allowlist is checked before the denylist and the disposable list, so it overrides both.
- The domain is taken from after the last `@`. Shape validation of the address is assumed to have happened upstream.
- The module deliberately makes no paid third-party verification API calls. Freshness of the disposable list is left to the upstream package.
