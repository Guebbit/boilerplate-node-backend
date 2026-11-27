/**
 * @module
 * In any module: the environment variables this module reads, declared once, typed and checked at
 * boot. No other file reads `process.env`. Here: the longest body a note may have.
 *
 * @see docs/operate/configuration.md#who-owns-what
 */

import { defineConfig } from '@infrastructure/config/define';
import { int } from '@infrastructure/config/fields';

/** The note module's slice of the environment. */
export const notesConfig = defineConfig({
    name: 'notes',
    shape: {
        NODE_NOTE_BODY_MAX_LENGTH: int({ default: 5000, min: 1, max: 20_000 })
    }
});
