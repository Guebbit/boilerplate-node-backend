---
source: shared/rules/log-redaction.yaml
source_sha256: 550e3103ce3b2ee8c4eb23b66c976c34c21b8bcb785cd98f8f7b298babc79db1
context_sha256: a41cc335cc75bde7e688848f2180282af7425fc4ce758a1a3376a2f120567db3
generated_at: 2026-12-14T10:23:24.540465+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/log-redaction.yaml

## Purpose
Declares which keys a log line or trace span may never carry in clear. Key names are compared after normalisation (lowercased, `_` and `-` dropped), so one entry covers every spelling (`new_password` / `newPassword` / `new-password`).

## Key elements
- `sensitiveFields`: exact key names treated as credentials (passwords, tokens, auth headers, `otp`, `jwt`, API/private keys, card data, `ssn`, etc.). Values are replaced with a marker, never hashed-and-kept. The generic names `key`, `linkurl`, `challenge`, `verifier` and `iban` are listed as exact names only, because as substrings they would match `idempotencyKey`, `statusCode` or `linkCount`.
- `sensitiveKeyFragments`: substring matches (`password`, `secret`, `token`, `signature`, `otpauth`, `backupcode`) that catch spellings like `resetToken`, `webhookSecret`, `x-hub-signature`.
- `personalFields`: personal data (`email`, `ip`, `phone`, `street`, `zip`, `fullname`). Not credentials, so the log mode `NODE_LOG_PERSONAL_FIELDS` decides whether to hash, redact or leave plain.
- `traceUrlSecrets`: query parameters no trace span may carry (`code`, `state`, `email`).

## Relationships
- `shared/rules/cookies.generated.yaml`: the cookie names are not listed in `sensitiveFields`. Rows there marked `secret: true` are added to it, so effective redaction is this file UNION those rows. The comment says the twin implementation does the same.
- `shared/cases/log-redaction.cases.yaml` and `shared/rules/semantic-log-names.yaml` are graph neighbors, but this file's content shows no direct interaction with either.

## Notes
- `code` is deliberately absent from `sensitiveKeyFragments` (it is the first thing a debugger reads), as is any broad `code|key|link` pattern. It is redacted only in trace URLs through `traceUrlSecrets`.
- `traceUrlSecrets` sits beside `sensitiveFields` and `sensitiveKeyFragments`, which also hide query values. A name already on either list needs no entry in `traceUrlSecrets`.
- `to` is intentionally not personal data: it is the transition/diff key (`{ from, to }`) and stays readable. A mail recipient is logged as `email`.
- Credentials and personal data are kept in separate lists on purpose.
