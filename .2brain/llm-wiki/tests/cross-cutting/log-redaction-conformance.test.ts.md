---
source: tests/cross-cutting/log-redaction-conformance.test.ts
source_sha256: dc2057b98fea42765ff6d3935ddb805f533dd25e5ce4ab3e2b2e73ceca94e1e4
context_sha256: 286f569648dc142fa391f07507fdae0245563b699ae819894f28c75f0d3ab647
generated_at: 2026-12-14T08:30:01.780486+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/log-redaction-conformance.test.ts

## Purpose
Conformance test that runs the shared case file `shared/cases/log-redaction.cases.yaml` against this repository's own log-redaction code. The same cases must be answered identically by the PHP twin's logger, so the two implementations stay in agreement. The key lists are in `shared/rules/log-redaction.yaml`, which the redaction code reads. The message mask is code, and this test pins it.

## Key elements
- `redactionCase`: a zod discriminated union on `kind`, built on `caseBase` from `@tests/cases`. It has three variants:
  - `key`: has a `key` and `expect` of `'redact'` or `'keep'`.
  - `traceUrl`: has an `input` request target and an `expect` string.
  - `message`: has an `input` message and an `expect` masked string.
- `HASH_SPAN`: a regex matching `{hash:X}` spans in an expected string. Each span stands for the digest of `X`.
- `describeCases('log-redaction', redactionCase, ...)`: registers one test per case, with a handler that branches on `kind`:
  - `key`: calls `redactSensitiveFields({ [key]: 'value' })`. The result counts as `keep` if the value is unchanged and as `redact` otherwise.
  - `traceUrl`: compares `redactUrlSecrets(input)` with `expect`.
  - `message`: compares `serializeError(new Error(input)).message` with `expect`.

## Relationships
- `src/infrastructure/adapters/logger.ts`: supplies `redactSensitiveFields` (the key-redaction walk) and `serializeError` (the error serializer that every logged error passes through).
- `src/infrastructure/runtime/otel-sdk.ts`: supplies `redactUrlSecrets`, which masks secrets in span request targets.
- `src/infrastructure/security/pseudonymise.ts`: supplies `correlationDigest`. It expands `{hash:X}` spans in the expected strings into the actual digest.
- `tests/support/cases.ts` (imported as `@tests/cases`): supplies `caseBase` and `describeCases`, which load and run the shared cases.

## Notes
- For `traceUrl` and `message` cases, `{hash:X}` spans are replaced with `correlationDigest(X)` before comparison. The YAML therefore does not hard-code digests, which may differ per environment.
- `message` cases go through `serializeError` rather than a mask function directly. The comment in the file says this also proves the wiring.
