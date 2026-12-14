---
source: shared/rules/log-redaction.yaml
source_sha256: 550e3103ce3b2ee8c4eb23b66c976c34c21b8bcb785cd98f8f7b298babc79db1
context_sha256: 81885b06124ef1d2b8bac58894c6dab4f2ce21e469b5ec9811bb854f5f078255
generated_at: 2026-12-14T07:33:25.240386+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/log-redaction.yaml

## Purpose
Declares which keys a log line or trace span must never carry in clear. Key names are compared after normalisation (lowercase, `_` and `-` dropped), so one entry covers every spelling (`new_password` / `newPassword` / `new-password`).

## Key elements
- `sensitiveFields`: exact credential names (passwords, tokens, `authorization`, `cookie`, `set-cookie`, `x-api-key`, `otp`, `jwt`, `secret`, `api_key`, `private_key`, `client_secret`, card data, `ssn`, `iban`, plus bare `key`, `linkurl`, `challenge`, `verifier`). Values are replaced with a marker, never hashed-and-kept.
- `sensitiveKeyFragments`: substring matches (`password`, `secret`, `token`, `signature`, `otpauth`, `backupcode`) for secrets whose spellings multiply (`resetToken`, `webhookSecret`, `x-hub-signature`).
- `personalFields`: `email`, `ip`, `phone`, `street`, `zip`, `fullname`. Not credentials; the log mode `NODE_LOG_PERSONAL_FIELDS` decides whether they are hashed, redacted or left plain.
- `traceUrlSecrets`: query parameters no trace span may carry: `code`, `state`, `email`.

## Relationships
- `cookie` cookies: the cookie names are deliberately not listed here. Rows with `secret: true` in `shared/rules/cookies.generated.yaml` are added to the sensitive list. Effective redaction is this file UNION those rows, and the "twin" implementation does the same.
- `shared/rules/semantic-log-names.yaml`: no interaction is visible in this file's content.

## Notes
- `key` is exact-match only, and is not a fragment, because substring matching would catch `idempotencyKey`, `statusCode` and `linkCount`.
- `code` is deliberately excluded from `sensitiveKeyFragments`, as is any broad `code|key|link` pattern, because debuggers read `code` first. It is covered only as a query parameter, through `traceUrlSecrets`.
- `to` is intentionally not personal data: mail recipients are logged as `email`, while `to` is the transition/diff key (`{ from, to }`) and stays readable.
- `traceUrlSecrets` sits beside the other two lists. Names already in `sensitiveFields` or `sensitiveKeyFragments` also hide query values and need no entry there.
- Personal fields are kept separate from credentials on purpose.
