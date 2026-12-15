---
source: tests/cross-cutting/ssrf-conformance.test.ts
source_sha256: 09739a851d86a79c145c30c2a01f0f19ddc29306acca94d53d62c789ae387d31
context_sha256: f769d68363adf225e109cb3cc387fd30120bcc18099d77e52e0af91e671fa1a1
generated_at: 2026-12-14T13:02:15.261093+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/ssrf-conformance.test.ts

## Purpose
Conformance test that runs the shared SSRF cases in `shared/cases/ssrf.cases.yaml` against `resolveSafeOutboundTarget`. The PHP twin's outbound guard must answer the same cases identically, so this keeps the two implementations in agreement. Every host in the cases is a literal IP, so no case touches DNS.

## Key elements
- `ssrfCase`: a zod discriminated union on `kind`, extending `caseBase`.
  - `address` cases carry an `address` string and `expect` of `allowed` or `refused`.
  - `url` cases carry a `url` string and `expect` as a free string, which is the exact outcome or refusal reason.
- `outcomeOf(url)`: calls `resolveSafeOutboundTarget`. It returns `'allowed'` on success and the `reason` of a `SsrfRefusedError` on refusal. It rethrows any other error.
- `describeCases('ssrf', ssrfCase, ...)`: the per-case runner. Each case first calls `clearSsrfExemptOrigins()`.
  - `url` cases assert that the outcome equals `expect`.
  - `address` cases build `https://<host>/`. IPv6 addresses are wrapped in `[...]` (detected with `isIPv6`).
  - For an `address` case the outcome is collapsed to `allowed` or `refused` and compared with `expect`.
  - If `expect` is `refused`, the reason must also be exactly `unsafe-address`.

## Relationships
- `src/infrastructure/adapters/ssrf-guard.ts`: provides `resolveSafeOutboundTarget`, the function under test, and `SsrfRefusedError`, whose `reason` is compared.
- `src/infrastructure/adapters/ssrf-exemptions.ts`: provides `clearSsrfExemptOrigins`, called before every case so exemptions set elsewhere can't change results.
- `tests/support/cases.ts` (imported as `@tests/cases`): provides `caseBase` and `describeCases`, which load the YAML cases and register the tests.

## Notes
- `address` cases only assert refusal for the address's range. The URL is well formed, so any reason other than `unsafe-address` fails the test.
- Use `url` cases when a specific refusal reason needs checking.
