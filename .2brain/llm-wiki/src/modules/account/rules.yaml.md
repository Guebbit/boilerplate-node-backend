---
source: src/modules/account/rules.yaml
source_sha256: e9c214ca335d89a968ada61891f3b35fee1c9374527161dcce5662a41396824f
context_sha256: d16c02f0441bcd9c7b2de536c56b3033131ca9010d58c5e122f36d28ea07c6d0
generated_at: 2026-12-24T23:58:17.129723+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/rules.yaml

## Purpose
Plain-data definition of the account module's two-factor numbers: lockout policy and delivered-code (email/SMS) parameters. It is the source of truth that a PHP counterpart copies. The file is not read at boot. `npm run regenerate` generates a TypeScript rules file from it.

## Key elements
- `twoFactor.lockout`: the per-account wrong-code policy.
  - `maxFailures: 10`: wrong codes an account may have reserved against its armed 2FA before it locks.
  - `lockMs: 900000`: the first lock of a run lasts 15 minutes. Each further lock in the run doubles it.
  - `lockMaxMs: 7200000`: the longest a lock may last, 2 hours.
  - `maxTotalFailures: 100`: wrong codes in a row, over every window, after which app and emailed codes stop and only a backup code works. A right code restarts the count. A password reset does not.
- `twoFactor.deliveredCodes`: the short numeric codes a delivered method (email, SMS) sends.
  - `digits: 6`: code length.
  - `ttlMs: 600000`: a delivered code is accepted for 10 minutes.
  - `resendSeconds: 30`: seconds between two deliveries of the same method. The client counts this down.
  - `maxAttempts: 5`: wrong guesses one code tolerates before it is burned. Per the file's comments, this limit is what protects six digits.

## Relationships
- The neighbor `src/modules/account/cases/code-normalization.cases.yaml` is related through the dependency graph. The rules file itself does not reference it.

## Notes
- Units are in the key names (`Ms`, `Seconds`). A rules file has no expressions, so durations are written out in full (for example `900000`, not `15 * 60 * 1000`).
- Edit this file, then run `npm run regenerate`. Do not hand-edit the generated output.
- The PHP twin copies these values, so a change here needs a matching change on the PHP side.
- `maxTotalFailures: 100` is tied to NIST SP 800-63B 3.2.2, which the comments cite as allowing at most 100 consecutive wrong codes. The comments say ten per window is what a person mistyping can plausibly reach.
