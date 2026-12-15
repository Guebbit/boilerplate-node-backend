---
source: tests/cross-cutting/log-redaction-conformance.test.ts
source_sha256: dc2057b98fea42765ff6d3935ddb805f533dd25e5ce4ab3e2b2e73ceca94e1e4
context_sha256: 286f569648dc142fa391f07507fdae0245563b699ae819894f28c75f0d3ab647
generated_at: 2026-12-14T12:57:29.776207+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/log-redaction-conformance.test.ts

## Purpose
Conformance test that runs the shared case file `shared/cases/log-redaction.cases.yaml` against this repository's log-redaction code. The PHP twin's logger must give identical answers to the same cases. The key lists live in `shared/rules/log-redaction.yaml`, which the redaction code reads itself. The message mask is code, so this test pins it.

## Key elements
- `redactionCase`: a zod discriminated union on `kind`, extending `caseBase`. It has three variants:
  - `key`: has a non-empty `key` and `expect` of `'redact'` or `'keep'`.
  - `traceUrl`: has an `input` string and an `expect` string.
  - `message`: has an `input` string and an `expect` string.
- `HASH_SPAN`: the regex `/\{hash:([^}]*)\}/g`. A `{hash:X}` span in an expected string stands for `correlationDigest(X)`.
- `describeCases('log-redaction', redactionCase, ...)`: registers one test per case. The handler branches on `kind`:
  - `key`: calls `redactSensitiveFields({ [key]: 'value' })`. If the value is unchanged the result is `keep`, otherwise `redact`. That result must match `expect`.
  - `traceUrl`: `redactUrlSecrets(input)` must equal `expect`, with each `{hash:X}` span replaced by `correlationDigest(X)`.
  - `message`: `serializeError(new Error(input)).message` must equal `expect`, with the same hash-span substitution.

## Relationships
- `src/infrastructure/adapters/logger.ts`: provides `redactSensitiveFields` (the key redaction walk) and `serializeError` (the message mask path).
- `src/infrastructure/runtime/otel-sdk.ts`: provides `redactUrlSecrets`, which masks secrets in span request targets.
- `src/infrastructure/security/pseudonymise.ts`: provides `correlationDigest`, used to expand `{hash:X}` spans into the expected digests.
- `tests/support/cases.ts` (imported as `@tests/cases`): provides `caseBase` and `describeCases`, the shared YAML case loader and runner.

## Notes
- The message case goes through `serializeError` on purpose. Every logged error passes through it, so the case also proves the mask is wired in.
- Key cases only test whether the value is replaced. They don't check what it is replaced with.
