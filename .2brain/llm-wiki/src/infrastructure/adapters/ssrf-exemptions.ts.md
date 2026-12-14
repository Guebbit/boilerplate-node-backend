---
source: src/infrastructure/adapters/ssrf-exemptions.ts
source_sha256: 2a3334d6155c6c02ba3ac8cf439f4c7ea49857a5e852c49b978dfcae75bf275a
context_sha256: 05fb00125a4b22ac7236bf8191a870e2d8de92922f6fa474e99ebdf726cc5a9e
generated_at: 2026-12-14T07:45:55.484786+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/ssrf-exemptions.ts

## Purpose
Holds the set of origins that the SSRF guard (`./ssrf-guard`) allows to resolve to a private address. The set is empty in production: nothing in `src/` registers an origin. A development or demo process may register its own sink before the application loads. The file has no imports, so development doubles and the jest setup can register an origin without loading the guard and its DNS imports before a test's own DNS mock is in place.

## Key elements
- `exemptOrigins` (module-private `Set<string>`): stores exempt origins in the form `https://host:port`. Matching is by origin, so an exemption covers one host and one port. A sink on `:3070` does not open the machine's other ports.
- `registerSsrfExemptOrigin(origin)`: adds an origin, written as `URL.origin` writes it (e.g. `https://127.0.0.1:3070`). It relaxes only the address check. The `https:` rule, credentials, parsing and DNS resolution still run in full.
- `clearSsrfExemptOrigins()`: empties the set. It is a test seam, so a suite that registers an origin should clear it afterward.
- `isSsrfExemptOrigin(origin)`: returns whether the origin was registered.

## Relationships
- `src/infrastructure/adapters/ssrf-guard.ts`: the guard is the consumer this file exists for. The exemption list is kept separate from it so that registering an origin does not import the guard.
- `tests/unit/infrastructure/adapters/ssrf-guard.test.ts`, `tests/cross-cutting/ssrf-conformance.test.ts` and `tests/fuzz/ssrf-guard.fuzz.test.ts`: test suites that exercise the guard. They are the likely users of the register and clear functions.

## Notes
- State is module-level and mutable. It is shared by everything in the process that imports this file.
- Origins must be passed in normalized `URL.origin` form, because lookup is an exact string match in the `Set`.
