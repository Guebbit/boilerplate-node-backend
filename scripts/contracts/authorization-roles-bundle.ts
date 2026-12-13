#!/usr/bin/env tsx
/**
 * `shared/rules/authorization-roles.generated.yaml`, assembled from the root file plus one fragment per
 * module: `npm run regenerate`.
 *
 * Fragments: a module's roles, grants and wording live in its own `authorization-roles.yaml`, so
 *            they never outlive its deletion; `./authorization-roles-assembly` is the proof.
 * `--check`: asserts the committed file is not stale. Kept out of `bundle-registry.ts` for the
 *            same reason as `./authorization-bundle`: the PHP twin reads this file too.
 *
 * @see docs/build/contract-fragmentation.md#the-seven-bundles
 * @see docs/understand/authorization-model.md#a-module-adds-to-the-roles
 */

import path from 'node:path';
import { assembleAuthorizationRoles } from './authorization-roles-assembly';
import { REPO_ROOT, MODULES_ROOT } from '../modules-on-disk';
import { writeOrCheck } from './generated-file';

/** The committed file every backend reads at boot. */
const OUTPUT_FILE = path.join(REPO_ROOT, 'shared', 'rules', 'authorization-roles.generated.yaml');

/** The roles file as the root and the fragments say it should read: written, or under `--check` compared. */
writeOrCheck(
    OUTPUT_FILE,
    assembleAuthorizationRoles({
        rootFile: path.join(REPO_ROOT, 'shared', 'rules', 'authorization-roles.root.yaml'),
        modulesRoot: MODULES_ROOT
    }),
    'its fragments',
    'npm run regenerate'
);
