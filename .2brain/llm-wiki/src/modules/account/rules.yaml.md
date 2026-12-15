---
source: src/modules/account/rules.yaml
source_sha256: e9c214ca335d89a968ada61891f3b35fee1c9374527161dcce5662a41396824f
context_sha256: 6ac8e28c179720ebfcec0fafbf1efb11f55c88d15dccfed2124af717b0a341b9
generated_at: 2026-12-14T11:17:54.016688+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/rules.yaml

## Purpose
Plain-data file holding the numeric policy for Account's two-factor authentication: lockout limits and delivered-code settings. Its header says a PHP twin copies these values. It isn't read at boot. `npm run regenerate` writes a generated TypeScript rules file from it. Units are in the key names, and the file has no expressions, so durations are written out in full.

## Key elements
All keys sit under `twoFactor`.

**`lockout`** is the per-account wrong-code policy:
- `maxFailures: 10`: wrong codes an account may have reserved against its armed 2FA before it locks.
- `lockMs: 900000`: length of the first lock in a run (15 minutes). Each further lock in the run doubles it.
- `lockMaxMs: 7200000`: cap on lock length (2 hours).
- `maxTotalFailures: 100`: wrong codes in a row, across all windows, after which app and emailed codes stop working and only a backup code works. A right code resets the count. A password reset does not.

**`deliveredCodes`** covers the short numeric codes sent by email or SMS:
- `digits: 6`: code length.
- `ttlMs: 600000`: how long a delivered code is accepted (10 minutes).
- `resendSeconds: 30`: seconds between two deliveries of the same method. This is what the client counts down.
- `maxAttempts: 5`: wrong guesses one code tolerates before it is burned. The comments say this limit, not the hash, protects the six digits.

## Relationships
- The neighbors `src/modules/account/cases/code-normalization.cases.yaml` and `src/modules/account/openapi.yaml` are in the same module's dependency graph. This file doesn't reference them, so no interaction is visible from its content.
- The header says `npm run regenerate` generates a TypeScript rules file from this file, and that a PHP twin copies these numbers. Neither is named as a graph neighbor here.

## Notes
- Edit the YAML, then regenerate. Changes don't take effect through this file at runtime.
- Keep the PHP copy in sync by hand. Nothing in the file enforces it.
- Write durations as literal numbers (`900000`, not `15 * 60 * 1000`), because rules files allow no expressions.
- The 100-failure total matches the NIST SP 800-63B 3.2.2 ceiling cited in the comments. The per-window limit of 10 is deliberately lower.
