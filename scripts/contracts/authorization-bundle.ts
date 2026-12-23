#!/usr/bin/env tsx
/**
 * `shared/authorization-keys.generated.yaml`, assembled from one fragment per module plus a root
 * residual file for the app-level rules: `npm run regenerate`.
 *
 * Fragments: each rule and set, and any verbs a module declares itself, live in its module's
 *            `authorization.yaml`, so a module's rules never outlive its deletion. That is a fact
 *            about this bundle (it reads only fragments that exist), checked in
 *            `./authorization-assembly`, not two hand-kept lists reconciled by a test.
 * `--check`: asserts the committed file is not stale, as every bundle in
 *            `scripts/contracts/bundle-registry.ts` does. Kept out of that registry because
 *            `shared` there means "the paired FRONTEND holds a copy"; this file is shared with the
 *            PHP twin, a repository this one has no access to and no pairing test for.
 *
 * @see docs/build/contract-fragmentation.md#the-seven-bundles
 * @see docs/understand/authorization.md#where-it-lives
 */

import path from 'node:path';
import { assembleAuthorizationKeys } from './authorization-assembly';
import { REPO_ROOT, MODULES_ROOT } from '../modules-on-disk';
import { writeOrCheck } from './generated-file';

/** The committed bundle every backend reads at boot. */
const OUTPUT_FILE = path.join(REPO_ROOT, 'shared', 'authorization-keys.generated.yaml');

/**
 * The order the original hand-written file had its sections in, kept so a PHP port's own diff of
 * this file stays small. A preference, not a registry — see `scripts/contracts/section-order.ts`. `core`'s two keys
 * sit between `locales` and `users`, where they always have.
 */
const PREFERRED_ORDER = [
    'products',
    'cart',
    'orders',
    'payments',
    'inventory',
    'delivery',
    'returns',
    'tasks',
    'locales',
    'core',
    'users',
    'account',
    'access',
    'audit-logs',
    'webhooks',
    'api-keys',
    'personal-tokens',
    'observability'
];

/** The bundle as the fragments say it should read: written, or under `--check` compared. */
writeOrCheck(
    OUTPUT_FILE,
    assembleAuthorizationKeys({
        // The root residual: everything no module owns.
        rootFile: path.join(REPO_ROOT, 'shared', 'contracts', 'authorization-keys.root.yaml'),
        // The app-level rules and sets that belong to `core`, not to one module — see `kernel/translation.ts`'s translation port.
        kernelFile: path.join(REPO_ROOT, 'shared', 'contracts', 'authorization-keys.kernel.yaml'),
        modulesRoot: MODULES_ROOT,
        preferred: PREFERRED_ORDER
    }),
    'its fragments',
    'npm run regenerate'
);
