---
source: scripts/audit/tier-parity/run-tier-parity.ts
source_sha256: 714b68983bac382fcbdba0845b42b3828b74a47587d3339a0ee8eecb2eca3aca
context_sha256: bf9618bc8517f4e587292ce6eeac8cf49f8e9bbfcb6adc3abf1bdeae4e42c593
generated_at: 2026-12-14T07:07:26.627416+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/tier-parity/run-tier-parity.ts

## Purpose
Command-line entry point for the tier-parity check, run via `npm run audit:tier-parity` from the repo root. It prints the differences between neighbouring tiers that `tier-parity.yaml` does not explain. It is a report, not a gate.

## Key elements
- **Top-level script (no exports):** Loads the config, runs the check against the current working directory, formats the result, and logs it with `console.log`.
- Uses `loadConfig`, `tierParity`, and `formatReport` from `./tier-parity`.

## Relationships
- Depends on `scripts/audit/tier-parity/tier-parity.ts`, which holds all the logic:
  - `loadConfig` reads the YAML config.
  - `tierParity(cwd, config)` computes the differences.
  - `formatReport` renders them as text.
- This file only wires those three together.

## Notes
- The exit code is 0 whatever the check finds. A git error, such as a tier's branch missing locally, stops the script.
- The config path is `path.join(process.cwd(), 'scripts/audit/tier-parity/tier-parity.yaml')`, so it is relative to `process.cwd()`. This is deliberate: the file is byte-identical in a CommonJS repo and an ESM repo, and `__dirname` and `import.meta` each exist in only one of them.
- It must be run from the repo root.
- The shebang is `#!/usr/bin/env tsx`.
