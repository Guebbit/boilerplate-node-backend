---
source: tests/unit/infrastructure/adapters/antibot.test.ts
source_sha256: 352337d83b6ba2c6589f51f29e98eafc0d9f5af530c9515c7a81c2ac3387a6e1
context_sha256: 00157470fd49312081b930d11303899fdb45aa90402f15721c256d30810625fd
generated_at: 2026-12-14T08:56:48.042556+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot.test.ts

## Purpose
Unit tests for `checkEmailPolicy` in `src/infrastructure/adapters/antibot.ts`, which resolves the `NODE_ANTIBOT_EMAIL_POLICY` env var into one of three postures: off (default), `disposable`, and `mx`. `node:dns/promises` is mocked so the suite is hermetic and needs no network access.

## Key elements
- `mockedResolveMx`, `mockedResolve4`, `mockedResolve6` — `jest.fn()` stand-ins for the MX, A and AAAA lookups. Each test configures the answers it needs.
- `jest.mock('node:dns/promises', ...)` — replaces `Resolver` with a class that delegates `resolveMx`/`resolve4`/`resolve6` to those mocks. It also records every constructor `options` argument in an exported `resolverOptions` array.
- `dnsError(code)` — builds an `Error` with a Node-style `code`, such as `ENOTFOUND`, `ENODATA`, `ETIMEOUT` or `ESERVFAIL`.
- `describe('checkEmailPolicy')` — the main suite.
  - The `beforeEach` makes `resolveMx` reject by default, so any unexpected DNS call fails the test. The `afterEach` resets all three mocks.
  - Default and invalid policy:
    - With the policy unset, a known disposable domain (`mailinator.com`) returns `'ok'`.
    - An unrecognised value (`'strict'`) throws an error mentioning `NODE_ANTIBOT_EMAIL_POLICY`.
  - `policy: disposable` cases:
    - A blocklisted domain is `'refused'`.
    - An ordinary domain is `'ok'`.
    - `NODE_ANTIBOT_EMAIL_ALLOWLIST` overrides the blocklist.
    - `NODE_ANTIBOT_EMAIL_DENYLIST_EXTRA` adds domains to the denylist.
    - No MX check is made.
  - `policy: mx` cases:
    - A disposable domain is refused without consulting DNS.
    - NXDOMAIN is refused.
    - A null MX (RFC 7505) is refused even if the domain has an A record.
    - No MX but an A or AAAA record is allowed (RFC 5321 fallback).
    - No MX and no address is refused.
    - Timeouts and SERVFAIL are allowed, because "unknown is not refusal".
    - A failed fallback address lookup that finds nothing is allowed.
    - A real MX record is allowed.
- `describe('the MX lookup')` — reads `resolverOptions` via `jest.requireMock` and asserts the resolver was built with `{ timeout: 2000, tries: 1 }`.

## Relationships
- `src/infrastructure/adapters/antibot.ts` — the module under test. Only `checkEmailPolicy` is imported, through the `@infrastructure` alias.
- `tests/support/environment.ts` — supplies `setEnvironment`, which sets the policy, allowlist and denylist env vars per test. The test file imports it as `@tests/environment`.

## Notes
- The adapter creates its `Resolver` at import time, before this file's `const`s exist. That is why the constructor options are captured inside the mock factory and read back with `jest.requireMock`.
- The policy is read fresh on each call, so there is no memoisation to reset. Tests only need to restore the env vars they changed.
- Result values are the strings `'ok'` and `'refused'`. An unrecognised policy throws instead of silently allowing everything.
