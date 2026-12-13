/**
 * @module
 * The cases harness, module branch — `tests/support/cases.ts`.
 *
 * `describeCases('<module>/<topic>', …)` must read `src/modules/<module>/cases/<topic>.cases.yaml`.
 * `fs` serves one virtual file there; a wrong path reaches the real `readFileSync` and throws ENOENT,
 * which fails this file. The bare `<topic>` branch is run by every cross-cutting conformance test.
 */

import { z } from 'zod';
import { caseBase, describeCases } from '@tests/cases';

/**
 * `fs` with `readFileSync` answering for `src/modules/notes/cases/example.cases.yaml` only; every
 * other path (jest's own reads, the real cases files) goes to the real one.
 * The path is built inside the factory: jest hoists it above this file's constants.
 */
jest.mock('node:fs', () => {
    const actual = jest.requireActual<typeof import('node:fs')>('node:fs');
    const { join } = jest.requireActual<typeof import('node:path')>('node:path');
    const virtualFile = join(
        __dirname,
        '..',
        '..',
        '..',
        'src/modules/notes/cases/example.cases.yaml'
    );
    return {
        ...actual,
        readFileSync: (...args: Parameters<typeof actual.readFileSync>) =>
            args[0] === virtualFile
                ? 'cases:\n  - name: the module branch reads the module folder\n    value: 1\n'
                : actual.readFileSync(...args)
    };
});

describeCases('notes/example', caseBase.extend({ value: z.number() }), (one) => {
    expect(one.value).toBe(1);
});
