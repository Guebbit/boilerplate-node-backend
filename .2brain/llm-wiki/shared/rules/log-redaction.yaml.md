---
source: shared/rules/log-redaction.yaml
source_sha256: 550e3103ce3b2ee8c4eb23b66c976c34c21b8bcb785cd98f8f7b298babc79db1
context_sha256: 81885b06124ef1d2b8bac58894c6dab4f2ce21e469b5ec9811bb854f5f078255
generated_at: 2026-12-24T23:39:09.393419+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/log-redaction.yaml

## Purpose
Declares which keys a log line or trace span must never carry in clear. Keys are compared after normalisation (lowercase, `_` and `-` dropped), so one entry covers every spelling (`new_password` / `newPassword` / `new-password`). It separates credentials, which are always masked, from personal data, whose handling depends on the log mode.

## Key elements
- `sensitiveFields`: exact key names for credentials (passwords, tokens, auth headers, API keys, OTP/JWT, card data, `ssn`, etc.). Values are replaced with a marker, never hashed-and-kept. It also holds a few short names (`key`, `linkurl`, `challenge`, `verifier`, `iban`) that are exact-match only.
- `sensitiveKeyFragments`: substrings that mark a key as secret: `password`, `secret`, `token`, `signature`, `otpauth`, `backupcode`. They catch spellings such as `resetToken`, `webhookSecret` and `x-hub-signature`.
- `personalFields`: `email`, `ip`, `phone`, `street`, `zip`, `fullname`. These are not credentials. The log mode `NODE_LOG_PERSONAL_FIELDS` decides whether they are hashed, redacted or left plain.
- `traceUrlSecrets`: query parameters that no trace span may carry: `code`, `state`, `email`.

## Relationships
- `shared/rules/cookies.generated.yaml` is the source of cookie names. The file says its `secret: true` rows are added to `sensitiveFields`, so effective redaction is this file UNION those rows. The comment says "the twin" does the same.
- `shared/rules/semantic-log-names.yaml` is a graph neighbor, but this file doesn't reference it.

## Notes
- Cookie names are intentionally not listed here. Don't duplicate them.
- `key` is an exact entry only. As a substring it would match `idempotencyKey`, `statusCode` and `linkCount`. `code` is deliberately left out of the fragments because it is the first thing a debugger reads, and no broad `code|key|link` pattern is wanted.
- `to` is not treated as personal data. It is the transition/diff key (`{ from, to }`) and stays readable. A mail recipient should be logged as `email`.
- `traceUrlSecrets` sits beside the other two lists. A name already in `sensitiveFields` or `sensitiveKeyFragments` also hides a query value and needs no entry in `traceUrlSecrets`.
