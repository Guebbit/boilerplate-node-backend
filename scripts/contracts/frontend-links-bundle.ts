#!/usr/bin/env tsx
/**
 * `shared/rules/frontend-links.generated.yaml`, assembled from the root file plus one fragment per module:
 * `npm run regenerate`.
 *
 * Fragments: the module that owns the page a link or staff row points at (else the module that
 *            reads it) declares it in its own `frontend-links.yaml`, so the row never outlives the module; `./frontend-links-assembly`
 *            is the proof.
 * `--check`: asserts the committed file is not stale. Kept out of `bundle-registry.ts` for the
 *            same reason as `./authorization-roles-bundle`: the frontend and the PHP twin read this file too.
 *
 * @see docs/build/contract-fragmentation.md#the-seven-bundles
 */

import path from 'node:path';
import { assembleFrontendLinks } from './frontend-links-assembly';
import { REPO_ROOT, MODULES_ROOT } from '../modules-on-disk';
import { writeOrCheck } from './generated-file';

/** The committed file every backend reads at boot, and the frontend's router test walks. */
const OUTPUT_FILE = path.join(REPO_ROOT, 'shared', 'rules', 'frontend-links.generated.yaml');

/** The links file as the root and the fragments say it should read: written, or under `--check` compared. */
writeOrCheck(
    OUTPUT_FILE,
    assembleFrontendLinks({
        rootFile: path.join(REPO_ROOT, 'shared', 'rules', 'frontend-links.root.yaml'),
        modulesRoot: MODULES_ROOT
    }),
    'its fragments',
    'npm run regenerate'
);
