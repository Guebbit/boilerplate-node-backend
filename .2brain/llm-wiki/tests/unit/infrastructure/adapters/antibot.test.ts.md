---
source: tests/unit/infrastructure/adapters/antibot.test.ts
source_sha256: 352337d83b6ba2c6589f51f29e98eafc0d9f5af530c9515c7a81c2ac3387a6e1
context_sha256: 00157470fd49312081b930d11303899fdb45aa90402f15721c256d30810625fd
generated_at: 2026-12-14T13:38:33.636877+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot.test.ts

## Purpose
Unit tests for `checkEmailPolicy` in the antibot adapter, which resolves the `NODE_ANTIBOT_EMAIL_POLICY` env var into one of its postures (off by default, `disposable`, `mx`). `node:dns/promises` is mocked so the suite never touches a real resolver or the network.

## Key elements
- **`mockedResolveMx`, `mockedResolve4`, `mockedResolve6`**: `jest.fn()` stand-ins for the MX, A and AAAA lookups.
- **`jest.mock('node:dns/promises')`**: replaces `Resolver` with a class that delegates `resolveMx`, `resolve4` and `resolve6` to those mocks. It records every constructor `options` argument in a `resolverOptions` array exposed by the mock module.
- **`dnsError(code)`**: builds an `Error` with a Node-style `code`, such as `ENOTFOUND`, `ENODATA`, `ETIMEOUT` or `ESERVFAIL`.
- **`describe('checkEmailPolicy')`**:
  - `beforeEach` makes `resolveMx` reject by default, so any unconfigured DNS call fails the test. `afterEach` resets all three mocks.
  - Top-level cases: with no policy set, a disposable domain returns `'ok'`. An unrecognised policy name (`strict`) rejects with an error mentioning `NODE_ANTIBOT_EMAIL_POLICY`.
  - **`policy: disposable`**: a blocklisted domain returns `'refused'` and an ordinary domain returns `'ok'`. `NODE_ANTIBOT_EMAIL_ALLOWLIST` overrides the blocklist. `NODE_ANTIBOT_EMAIL_DENYLIST_EXTRA` adds refusals. No MX lookup is made.
  - **`policy: mx`**:
    - A disposable domain is refused without consulting DNS.
    - Refused: NXDOMAIN (`ENOTFOUND`), a null MX (RFC 7505) even when the domain has an A record, and no MX with no address at all.
    - Allowed: no MX but an A record, an empty MX answer with an AAAA record, a real MX, and lookup failures that find nothing (`ETIMEOUT`, `ESERVFAIL`, or a failed fallback lookup).
- **`describe('the MX lookup')`**: reads `resolverOptions` through `jest.requireMock` and asserts the resolver was built with `{ timeout: 2000, tries: 1 }`.

## Relationships
- Tests `checkEmailPolicy` from `src/infrastructure/adapters/antibot.ts`, imported as `@infrastructure/adapters/antibot`.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to set or unset `NODE_ANTIBOT_EMAIL_POLICY`, `NODE_ANTIBOT_EMAIL_ALLOWLIST` and `NODE_ANTIBOT_EMAIL_DENYLIST_EXTRA`.

## Notes
- The policy is read fresh on each call, so no memoisation needs resetting. Each test only restores the env vars it touched.
- The adapter builds its `Resolver` at import time, before this file's `const`s exist. That is why the constructor options are stored inside the mock factory and read back with `jest.requireMock`.
- The tests treat DNS timeouts and SERVFAIL as `'ok'` ("unknown is not refusal"), and only definitive absence as `'refused'`.
