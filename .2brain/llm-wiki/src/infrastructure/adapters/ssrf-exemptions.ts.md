---
source: src/infrastructure/adapters/ssrf-exemptions.ts
source_sha256: 2a3334d6155c6c02ba3ac8cf439f4c7ea49857a5e852c49b978dfcae75bf275a
context_sha256: b8c074296da558b51e3d5b93529f86e2d22f48dcf474db3acf3621109d3679cc
generated_at: 2026-12-14T10:36:37.246125+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/ssrf-exemptions.ts

## Purpose
Holds a process-wide registry of origins that the SSRF guard (`./ssrf-guard`) allows to resolve to a private address. The registry is empty in production, since nothing in `src/` registers an origin. Development or demo processes and test setups may register their own sink before the application loads. The file has no imports, so doubles and the jest setup can register an origin without loading the guard and its DNS imports before a test's own DNS mock is in place.

## Key elements
- `exemptOrigins` (module-private): a `Set<string>` of exempt origins.
- `registerSsrfExemptOrigin(origin)`: adds an origin, written as `URL.origin` writes it (e.g. `https://127.0.0.1:3070`). It relaxes only the address check. The `https:` rule, credentials, parsing and DNS resolution still run in full.
- `clearSsrfExemptOrigins()`: empties the registry. It is a test seam, and a suite that registers an origin should put it back.
- `isSsrfExemptOrigin(origin)`: returns whether the origin was registered.

## Relationships
- `ssrf-guard.ts` is the consumer. Its address check relies on this registry (per the module doc, the guard is what the exemptions apply to).
- The webhook sink double (`scenarios/support/doubles/webhook-sink.ts`) and the test receiver (`tests/support/webhook-receiver.ts`) are development and test helpers that register local sinks. The module doc names the development doubles and the jest setup as intended registrants.
- The SSRF guard unit, fuzz and conformance tests, the webhook contract and fuzz tests, and the webhooks seed integration test sit alongside it in the dependency graph. They exercise the guard and the webhook flow with exemptions in play.

## Notes
- Exemptions are keyed by origin (scheme, host and port), not host. A sink on `:3070` does not open the machine's other ports.
- Origin matching is an exact string match on `Set` membership, so callers must pass the normalized `URL.origin` form.
- State is module-level and mutable, so tests must call `clearSsrfExemptOrigins()` to avoid leaking exemptions between suites.
