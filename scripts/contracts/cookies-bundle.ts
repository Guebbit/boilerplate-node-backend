#!/usr/bin/env tsx
/**
 * `shared/rules/cookies.generated.yaml`, assembled from the root file plus one fragment per module:
 * `npm run regenerate`.
 *
 * Fragments: the module that sets a cookie declares it in its own `cookies.yaml`, so the row never
 *            outlives the module; `./cookies-assembly` is the proof.
 * `--check`: asserts the committed file is not stale. Kept out of `bundle-registry.ts` for the
 *            same reason as `./frontend-links-bundle`: the frontend and the PHP twin read this file too.
 *
 * @see docs/build/contract-fragmentation.md#the-seven-bundles
 */

import path from 'node:path';
import { assembleCookies } from './cookies-assembly';
import { REPO_ROOT, MODULES_ROOT } from '../modules-on-disk';
import { writeOrCheck } from './generated-file';

/** The committed file every backend reads at boot, and the frontend's privacy table walks. */
const OUTPUT_FILE = path.join(REPO_ROOT, 'shared', 'rules', 'cookies.generated.yaml');

/** The cookies file as the root and the fragments say it should read: written, or under `--check` compared. */
writeOrCheck(
    OUTPUT_FILE,
    assembleCookies({
        rootFile: path.join(REPO_ROOT, 'shared', 'rules', 'cookies.root.yaml'),
        modulesRoot: MODULES_ROOT
    }),
    'its fragments',
    'npm run regenerate'
);
