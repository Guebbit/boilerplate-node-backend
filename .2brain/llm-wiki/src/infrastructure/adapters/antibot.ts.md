---
source: src/infrastructure/adapters/antibot.ts
source_sha256: b5b44b42fecad3d1f508d4f7ef75be52f9825a64d0aa88670ff550d0aa891371
context_sha256: c4e17ee84d1ff8c7f49b02903021dfc138cce37cd4efe767944b78a369185d21
generated_at: 2026-12-14T10:30:16.990297+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot.ts

## Purpose
Implements rung 2 of the anti-automation ladder: deciding whether an email address may proceed, based on its domain. Depending on the `NODE_ANTIBOT_EMAIL_POLICY` setting, it refuses known disposable-inbox domains or, more strictly, domains that cannot receive mail. The policy is off by default. This module only answers yes/no. Each caller decides what a `refused` verdict means for its own endpoint.

## Key elements
- `EmailPolicy`: type for the three postures, `'off' | 'disposable' | 'mx'`.
- `resolveEmailPolicy()`: reads the active policy from `antibotConfig().NODE_ANTIBOT_EMAIL_POLICY` on every call. It is exported so other modules can publish the policy. It throws if the variable holds a value outside the closed set.
- `checkEmailPolicy(email)`: the main export. It returns `Promise<RungVerdict>`, resolving to `'ok'` or `'refused'`. Order of checks:
  1. Policy `off` returns `ok`.
  2. The domain is taken from after the last `@` and lower-cased.
  3. A domain in `NODE_ANTIBOT_EMAIL_ALLOWLIST` returns `ok`.
  4. A domain in `NODE_ANTIBOT_EMAIL_DENYLIST_EXTRA`, or one that `isDisposableEmailDomain` (from `disposable-email-domains-js`) flags, returns `refused`.
  5. Policy `disposable` returns `ok` at this point.
  6. Policy `mx` returns the result of the DNS mail-target check.
- `mxResolver`: a `node:dns/promises` `Resolver` with a 2000 ms timeout and 1 try, so a slow nameserver cannot stall a signup request.
- `hasMxRecord(domain)`: the DNS check used only by the `mx` policy. It resolves `false` only on evidence of no mail: NXDOMAIN, a null MX (RFC 7505), or no MX and no A/AAAA records.
- `hasAddressRecord(domain)`: the RFC 5321 §5.1 fallback. A domain with an A or AAAA record counts as a mail target.
- `isNoDataError` / `addressesOf`: helpers that treat `ENOTFOUND`/`ENODATA` as "no data" (an empty result) and let other failures reject.

## Relationships
- `src/infrastructure/adapters/antibot-verdict.ts`: supplies the `RungVerdict` type returned by `checkEmailPolicy`.
- `src/infrastructure/adapters/config.ts`: `antibotConfig()` supplies the policy, allowlist and extra denylist.
- `src/infrastructure/adapters/logger.ts`: used to log warnings when MX or fallback address lookups fail.
- `src/modules/account/services/signup.ts`: calls `checkEmailPolicy` in a `.then` chain.
- `src/modules/antibot/service.ts`: this is the human-challenge module mentioned in the `resolveEmailPolicy` doc comment, which says its `GET /config` entry publishes the policy alongside rung 3's provider. The file does not show the call itself.
- `tests/unit/infrastructure/adapters/antibot.test.ts`: unit tests for this module.

## Notes
- Lookup failures do not refuse. A timeout, SERVFAIL or any other failed DNS lookup resolves `true` and logs a warning. Only positive evidence of "no mail" refuses.
- `checkEmailPolicy` wraps its body in `Promise.resolve().then(...)`. An invalid policy value therefore shows up as a rejected promise instead of a synchronous throw that `.then`-chained callers would miss.
- The disposable list is maintained upstream (the `disposable-email-domains` community list). This module does not call any paid verification API.
- The allowlist is checked before both the denylist and the disposable list, so an allowlisted domain always passes.
