---
source: tests/cross-cutting/ssrf-conformance.test.ts
source_sha256: 09739a851d86a79c145c30c2a01f0f19ddc29306acca94d53d62c789ae387d31
context_sha256: f769d68363adf225e109cb3cc387fd30120bcc18099d77e52e0af91e671fa1a1
generated_at: 2026-12-14T08:33:28.240672+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/ssrf-conformance.test.ts

## Purpose
A conformance test that runs the shared SSRF cases in `shared/cases/ssrf.cases.yaml` against `resolveSafeOutboundTarget`. The PHP twin's outbound guard must answer the same cases identically. Every host in the cases is a literal IP, so no case performs DNS resolution.

## Key elements
- `ssrfCase` — a zod discriminated union on `kind`, extending `caseBase`:
  - `address` cases carry an `address` string and `expect` of `allowed` or `refused`.
  - `url` cases carry a full `url` string and an `expect` string, which is the expected outcome (`allowed` or a refusal reason).
- `outcomeOf(url)` — calls `resolveSafeOutboundTarget`. It returns `'allowed'` on success, or the `SsrfRefusedError.reason` on refusal. Any other error is rethrown.
- `describeCases('ssrf', ssrfCase, ...)` — registers one test per YAML case. Each test first calls `clearSsrfExemptOrigins()`.
  - `url` cases: the outcome must equal `expect` exactly.
  - `address` cases: the address is wrapped as `https://<host>/`, with IPv6 addresses bracketed (detected with `isIPv6`). The outcome is collapsed to `allowed` or `refused` and compared to `expect`.
  - `address` cases expecting `refused`: the reason must also be `unsafe-address`.

## Relationships
- `src/infrastructure/adapters/ssrf-guard.ts` — provides `resolveSafeOutboundTarget`, the function under test, and `SsrfRefusedError`, whose `reason` is compared with the expected values.
- `src/infrastructure/adapters/ssrf-exemptions.ts` — provides `clearSsrfExemptOrigins`, called before each case so exemptions registered elsewhere cannot change results.
- `tests/support/cases.ts` — imported as `@tests/cases`. It provides `caseBase` (the base schema for each case) and `describeCases` (loads and runs the cases).

## Notes
- The `address` branch asserts that a refused address fails for its range only (`unsafe-address`). It does this because the URL it builds is always well formed, so any other reason would mean the wrong check fired.
- Because each test clears exemptions, the cases cover the guard's default behavior only.
