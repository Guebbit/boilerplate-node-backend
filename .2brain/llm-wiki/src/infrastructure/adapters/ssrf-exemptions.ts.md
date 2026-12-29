---
source: src/infrastructure/adapters/ssrf-exemptions.ts
source_sha256: 2a3334d6155c6c02ba3ac8cf439f4c7ea49857a5e852c49b978dfcae75bf275a
context_sha256: 41995ad763ae1ee1a20d8a08861da9f02950852a5c94f3bf3edcc6fed963ae7e
generated_at: 2026-12-29T06:03:53.571318+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/ssrf-exemptions.ts

## Purpose
Holds the registry of origins that the SSRF guard (`./ssrf-guard`) allows to resolve to a private address. The registry is empty in production, because nothing in `src/` registers an origin. A development or demo process can register its own sink before the application loads. The file has no imports. This lets development doubles and the jest setup register an origin without loading the guard and its DNS imports before a test's own DNS mock is in place.

## Key elements
- `exemptOrigins` (module-private): a `Set<string>` of origins in the form `https://host:port`.
- `registerSsrfExemptOrigin(origin)`: adds an origin, which should be written as `URL.origin` writes it (e.g. `https://127.0.0.1:3070`). It relaxes only the address check. The `https:` rule, credentials, parsing and DNS resolution still run in full.
- `clearSsrfExemptOrigins()`: empties the set. It is a test seam, so a suite that registers an origin should restore the state afterwards.
- `isSsrfExemptOrigin(origin)`: returns whether the origin was registered.

## Relationships
- `ssrf-guard.ts` is the consumer. This file's header says the guard is what honours the exemptions.
- The graph neighbors listed below are tests and test support code that register or clear exemptions, or that exercise the guard and the webhook sink. They are the callers this file is built for:
  - `tests/support/webhook-receiver.ts`
  - `tests/unit/scenarios/webhook-sink.test.ts`
  - `tests/integration/scenarios/webhooks-seed.test.ts`
  - `tests/unit/infrastructure/adapters/ssrf-guard.test.ts`
  - `tests/cross-cutting/ssrf-conformance.test.ts`
  - `tests/fuzz/ssrf-guard.fuzz.test.ts`
  - `src/modules/webhooks/tests/contract/webhooks.contract.test.ts`
  - `src/modules/webhooks/tests/fuzz/webhook-ssrf.fuzz.test.ts`

## Notes
- Exemptions are per origin, so they cover one host and one port. An exemption for a sink on `:3070` does not open the other ports on that machine.
- Matching is an exact string comparison against the set. Origins must be in the normalized `URL.origin` form.
- The registry is module-level mutable state with no unregister for a single origin. The only way to remove an exemption is `clearSsrfExemptOrigins()`, which removes all of them.
