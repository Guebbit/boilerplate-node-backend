---
source: shared/rules/log-redaction.yaml
source_sha256: 550e3103ce3b2ee8c4eb23b66c976c34c21b8bcb785cd98f8f7b298babc79db1
context_sha256: d62acb22c326d176db92f1c15511800700d2670cc4b1b476f127d72627e362db
generated_at: 2026-12-29T05:12:16.127144+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/log-redaction.yaml

## Purpose
Declares which log-line and trace-span keys must never appear in clear. It is a shared rule list: one set of key names that logging and tracing redaction (and a "twin" implementation) read. Keys are compared after normalisation (lowercase, `_` and `-` dropped), so `new_password`, `newPassword` and `new-password` all match one entry.

## Key elements
- `sensitiveFields`: credential keys matched by exact normalised name (passwords, tokens, `authorization`, `cookie`, `set-cookie`, `x-api-key`, `otp`, `jwt`, secrets, API/private keys, card number, `cvv`, `ssn`, `iban`, and similar). Values are replaced with a marker and never hashed-and-kept. The bare names `key`, `linkurl`, `challenge` and `verifier` are listed as exact names only, because as substrings they would hit `idempotencyKey`, `statusCode` and `linkCount`.
- `sensitiveKeyFragments`: substrings that flag a key as secret: `password`, `secret`, `token`, `signature`, `otpauth`, `backupcode`. `code` and any broad `code|key|link` pattern are deliberately excluded.
- `personalFields`: `email`, `ip`, `phone`, `street`, `zip`, `fullname`. These are personal data, not credentials, so the log mode `NODE_LOG_PERSONAL_FIELDS` decides whether they are hashed, redacted or left plain.
- `traceUrlSecrets`: query parameters no trace span may carry: `code`, `state`, `email`.

## Relationships
- The cookie names are not listed here. The `secret: true` rows of `cookies.generated.yaml` are added to the sensitive list, so effective redaction is this file UNION those rows. The twin does the same.
- `shared/rules/semantic-log-names.yaml` is a graph neighbor. This file does not reference it directly, and the content shown gives no further interaction.

## Notes
- Keep credentials and personal data in separate lists. Their handling differs: credentials are always masked, personal fields follow the log mode.
- `traceUrlSecrets` is separate from the other lists, but those also hide query values. A name already in `sensitiveFields` or `sensitiveKeyFragments` needs no entry in `traceUrlSecrets`.
- `to` is intentionally not a personal field. It is the transition and diff key (`{ from, to }`) and stays readable. A mail recipient is logged as `email`.
- `code` is deliberately not a general fragment, because debuggers rely on it. It is hidden only in trace URL query strings.
