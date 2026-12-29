---
source: shared/rules/log-redaction.yaml
source_sha256: 550e3103ce3b2ee8c4eb23b66c976c34c21b8bcb785cd98f8f7b298babc79db1
context_sha256: d62acb22c326d176db92f1c15511800700d2670cc4b1b476f127d72627e362db
generated_at: 2026-12-29T05:59:14.002850+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/log-redaction.yaml

## Purpose
Declares which log-line and trace-span fields must never appear in clear. It is a shared rule list of field names, split by how each category is treated. Keys are compared after normalisation (lowercase, `_` and `-` dropped), so one entry covers every spelling, e.g. `new_password`, `newPassword` and `new-password`.

## Key elements
- `sensitiveFields`: exact key names for credentials, such as passwords, tokens, `authorization`, `cookie`, `set-cookie`, `otp`, `jwt`, `api_key`, `private_key`, `client_secret`, card data (`credit_card`, `card_number`, `cvv`), `ssn`, and `iban`. Matching values are replaced with a marker, never hashed and kept. The generic names `key`, `linkurl`, `challenge` and `verifier` are exact-match only.
- `sensitiveKeyFragments`: substrings that flag a key as secret: `password`, `secret`, `token`, `signature`, `otpauth`, `backupcode`. They catch spellings like `resetToken`, `webhookSecret` and `x-hub-signature`.
- `personalFields`: `email`, `ip`, `phone`, `street`, `zip`, `fullname`. These are personal data, not credentials. The log mode `NODE_LOG_PERSONAL_FIELDS` decides whether they are hashed, redacted or left plain.
- `traceUrlSecrets`: query parameters no trace span may carry: `code`, `state`, `email`.

## Relationships
- `cookies.generated.yaml` (referenced in the file's comments): its rows with `secret: true` are added to `sensitiveFields`. Effective redaction is this file UNION those rows. The comment says "the twin" does the same.
- `shared/rules/semantic-log-names.yaml` is a graph neighbor. This file does not reference it directly.

## Notes
- `key` is deliberately exact-only. As a substring it would hide `idempotencyKey`, `statusCode` and `linkCount`.
- `code` is deliberately absent from `sensitiveKeyFragments` because debuggers need to read it. There is also no broad `code|key|link` pattern. `code` is only hidden as a trace URL query parameter.
- `to` is not personal data. It is the transition/diff key (`{ from, to }`) and stays readable. A mail recipient is logged as `email`.
- `traceUrlSecrets` sits beside the other two lists. A name already in `sensitiveFields` or `sensitiveKeyFragments` also hides query values and needs no entry in it.
