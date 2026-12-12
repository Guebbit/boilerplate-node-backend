/**
 * @module
 * The schema of `rules.yaml` and what `npm run regenerate` writes from it.
 * In any module: numbers and lists the PHP twin copies, as data.
 * Here: the argon2id cost every new password hash is made with.
 *
 * @see docs/understand/shared-rules.md#_3-·-layout
 */

import { z } from 'zod';
import type { GenerateSpec } from '../../infrastructure/config/shared-rules/generate-spec';

/** A positive whole number. */
const positive = z.int().positive();

/** Shape of `rules.yaml`. */
export const rulesSchema = z.strictObject({
    passwordHash: z.strictObject({
        /** Memory cost in KiB (`m`). */
        memoryKib: positive,
        /** Passes over that memory (`t`). */
        passes: positive,
        /** Lanes (`p`). */
        parallelism: positive
    })
});

/** What `rules.yaml` generates: `rules.generated.ts`. */
export const rulesGenerate: GenerateSpec = {
    out: 'src/modules/users/rules.generated.ts',
    exports: [
        {
            exportName: 'passwordHashCost',
            shape: 'verbatim',
            field: 'passwordHash',
            description: 'The argon2id cost every new password hash is made with.'
        }
    ]
};
