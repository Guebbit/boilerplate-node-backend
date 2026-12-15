---
source: scripts/audit/tier-parity/run-tier-parity.ts
generated_at: 2026-12-14T09:56:50.492349+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/tier-parity/run-tier-parity.ts

## Purpose
Command-line entry point for the tier-parity check, run with `npm run audit:tier-parity` from the repo root. It prints the differences between neighbouring tiers that the tier-parity config does not explain. It is a report: it exits 0 whatever it finds.

## Key elements
- No exports. The file is a script that runs on import, with a `#!/usr/bin/env tsx` shebang.
- The whole body is one expression: `console.log(formatReport(tierParity(process.cwd(), loadConfig(<config path>))))`.
- The config path is `scripts/audit/tier-parity/tier-parity.yaml`, joined onto `process.cwd()`. It is built as a string in this file; the file itself is not among the graph neighbours.

## Relationships
- Imports `formatReport`, `loadConfig` and `tierParity` from `./tier-parity` (`tier-parity.ts`), which holds all the logic:
  - `loadConfig` reads the config.
  - `tierParity` takes the repo root and the config and computes the unexplained differences.
  - `formatReport` renders the result as text.
- This file only wires those three together and prints the result.

## Notes
- The config path is relative to `process.cwd()`, not `__dirname` or `import.meta`. This is so the file can stay byte-identical in a CommonJS repo and an ESM repo, where each of those exists in only one. Run it from the repo root.
- Errors from git, such as a tier's branch missing locally, are not caught and stop the script. This is the only way it fails.
