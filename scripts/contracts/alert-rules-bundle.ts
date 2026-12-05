#!/usr/bin/env tsx
/**
 * `docker/observability/prometheus.alert-rules.yaml` and its `.test.yaml`, assembled from a root
 * file plus one fragment per module: `npm run regenerate`.
 *
 * `--check`: asserts both files are not stale.
 *
 * @see docs/build/regenerating.md#the-generated-output-and-what-is-committed
 */

import path from 'node:path';
import { assembleAlertRules } from './alert-rules-assembly';
import { REPO_ROOT, MODULES_ROOT } from '../modules-on-disk';
import { writeOrCheck } from './generated-file';

/** The observability folder both files live in, roots and outputs alike. */
const OBSERVABILITY = path.join(REPO_ROOT, 'docker', 'observability');

/** The two files' text. */
const { rules, tests } = assembleAlertRules({
    rulesRootFile: path.join(OBSERVABILITY, 'prometheus.alert-rules.root.yaml'),
    testsRootFile: path.join(OBSERVABILITY, 'prometheus.alert-rules.test.root.yaml'),
    modulesRoot: MODULES_ROOT
});

writeOrCheck(
    path.join(OBSERVABILITY, 'prometheus.alert-rules.yaml'),
    rules,
    'its fragments',
    'npm run regenerate'
);

writeOrCheck(
    path.join(OBSERVABILITY, 'prometheus.alert-rules.test.yaml'),
    tests,
    'its fragments',
    'npm run regenerate'
);
