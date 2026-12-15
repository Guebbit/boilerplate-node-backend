---
source: tests/support/problem.ts
source_sha256: 99cc09f2a20f8cb267f245f1f09cac2f6961478eb6ccae029b806aa73809350f
context_sha256: 45e2664e9d2f7d8da9758a28df3b56bf29efb030b7587bd83a675b52f68af2df
generated_at: 2026-12-14T13:28:58.038784+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/problem.ts

## Purpose
Test helper for comparing problem-details error responses. Each response's `instance` member is `urn:uuid:` plus the request id, so it differs between any two requests. This file provides a way to strip that member so tests can assert that two requests got the same answer (for example an enumeration guard, or a malformed id versus an unknown one).

## Key elements
- `withoutInstance(body: object): object`: returns a copy of a parsed problem-details body with `instance` set to `undefined`. All other members are kept.

## Relationships
The listed neighbors are the test files that depend on this helper. They are the account contract tests (`code-delivery.contract.test.ts`, `lifecycle.contract.test.ts`), the account integration tests (`delete-account.test.ts`, `login-restore.test.ts`), and the shared integration tests (`bad-bodies.test.ts`, `malformed-ids.test.ts`). They use it when comparing error bodies from separate requests.

## Notes
- `instance` is overwritten with `undefined` rather than deleted. The key stays present, but with an `undefined` value. Equality assertions that treat `undefined` properties as absent will ignore it.
- The return type is the bare `object`, so callers get no typed access to the members.
