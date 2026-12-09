#!/usr/bin/env tsx
/**
 * @module
 * Command line for the tier-parity check: `npm run audit:tier-parity`, run from the repo root.
 *
 * Prints the differences between neighbouring tiers that `tier-parity.yaml` does not explain.
 * Exit 0 whatever it finds (it is a report); git's own error (a tier's branch missing here) stops it.
 * The config path is `process.cwd()`-relative: this file is byte-identical in a CommonJS repo and an
 * ESM one, where `__dirname` and `import.meta` each exist in only one.
 */
import path from 'node:path';
import { formatReport, loadConfig, tierParity } from './tier-parity';

console.log(
    formatReport(
        tierParity(
            process.cwd(),
            loadConfig(path.join(process.cwd(), 'scripts/audit/tier-parity/tier-parity.yaml'))
        )
    )
);
