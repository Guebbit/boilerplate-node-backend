---
source: src/modules/account/rules.yaml
source_sha256: a376d46842e81ed3e4e6abf292d84101befbd1976a9aec6f655956f3901d707d
context_sha256: b779e9b303eb1e2c662fc97935f19a585287c38c2c9b889b28c144cc4cd15f72
generated_at: 2026-12-29T06:21:31.421558+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/rules.yaml

## Purpose
Plain-data definition of the account module's two-factor numbers: lockout policy and delivered-code (email/SMS) parameters. It is not read at boot. `npm run regenerate` generates `rules.generated.ts` from it, and the file header says a PHP twin copies the values. Units are in the key names, and rules files contain no expressions, so durations are written out in full milliseconds.

## Key elements
All keys are under `twoFactor`.

**`lockout`** (per-account wrong-code policy):
- `maxFailures: 10`: wrong codes an account may have reserved against its armed 2FA before it locks.
- `lockMs: 900000`: first lock of a run lasts 15 minutes. Each further lock in the run doubles it.
- `lockMaxMs: 7200000`: cap on lock duration (2 hours).
- `maxTotalFailures: 100`: wrong codes in a row, across all windows, after which app and emailed codes stop until a backup code works or an email undo leaves no app on. A right code resets the count. A password reset does not.

**`deliveredCodes`** (email/SMS codes):
- `digits: 6`: code length.
- `ttlMs: 600000`: how long a delivered code is accepted (10 minutes).
- `resendSeconds: 30`: minimum gap between two deliveries of the same method. The client counts this down.
- `maxAttempts: 5`: wrong guesses one code tolerates before it is burned. This limit, not the hash, is what protects the six digits.

## Relationships
- Neighbor `src/modules/account/module.yaml` sits in the same module directory. The rules file itself states no link to it.
- Per its header comment, the generated `rules.generated.ts` and the PHP twin are the consumers of these values. Neither is in the neighbor list.

## Notes
- Edit this file, then run `npm run regenerate`. Nothing reads the YAML at runtime.
- The `maxTotalFailures` ceiling of 100 matches the NIST SP 800-63B 3.2.2 limit on consecutive wrong codes. The per-window value of 10 is chosen as what a person mistyping can plausibly reach.
- Durations in `lockMs`, `lockMaxMs` and `ttlMs` are milliseconds. `resendSeconds` is in seconds.
