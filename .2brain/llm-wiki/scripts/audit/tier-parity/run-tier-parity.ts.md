---
source: scripts/audit/tier-parity/run-tier-parity.ts
generated_at: 2026-12-19T06:01:51.412879+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/tier-parity/run-tier-parity.ts

## Purpose
Command-line entry point for the tier-parity check, run with `npm run audit:tier-parity` from the repo root. It prints the differences between neighbouring tiers that the tier-parity config does not explain. It is a report only: it exits 0 whatever it finds.

## Key elements
- The file has no exports. It is a single top-level `console.log` call that chains three functions imported from `./tier-parity`:
  - `loadConfig(...)` loads the config from the path `scripts/audit/tier-parity/tier-parity.yaml`, resolved against `process.cwd()`.
  - `tierParity(process.cwd(), config)` computes the differences.
  - `formatReport(...)` turns the result into the text that gets printed.

## Relationships
- Depends only on `scripts/audit/tier-parity/tier-parity.ts`, which supplies `formatReport`, `loadConfig` and `tierParity`. This file holds no logic of its own.

## Notes
- The config path and the repo root both come from `process.cwd()`, so the script must be run from the repo root. It avoids `__dirname` and `import.meta` so the file stays byte-identical in a CommonJS repo and an ESM repo, since each of those exists in only one of the two.
- A non-zero exit can only come from an uncaught error. Git's own error, such as a tier's branch missing locally, stops the script.
- The shebang is `#!/usr/bin/env tsx`.
