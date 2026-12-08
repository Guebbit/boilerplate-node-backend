#!/usr/bin/env tsx
/**
 * `npm run regenerate` — writes `src/modules.generated.ts` from the module folders
 * (`scripts/docs/module-registry.ts`). `--check` reports drift instead of writing.
 */

import path from 'node:path';
import { writeOrCheck } from '../contracts/generated-file';
import { MODULES_ROOT } from '../modules-on-disk';
import { moduleRegistryFor } from './module-registry';

writeOrCheck(
    path.join(MODULES_ROOT, '..', 'modules.generated.ts'),
    moduleRegistryFor(MODULES_ROOT),
    'the module folders',
    'npm run regenerate'
);
