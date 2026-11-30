/**
 * @module
 * Where the Chromium binary lives. Read per call by `services/pdf.ts`, so a test can point it
 * elsewhere. The image carries the binary exactly when this module's folder is in the tree
 * (`docker/Dockerfile` tests for it).
 *
 * @see docs/modules/browser.md#renders
 */

import { defineConfig } from '@infrastructure/config/define';
import { text } from '@infrastructure/config/fields';

/** The browser binary `puppeteer-core` launches; it ships none of its own. */
export const browserConfig = defineConfig({
    name: 'browser',
    shape: {
        PUPPETEER_EXECUTABLE_PATH: text({ default: '/usr/bin/chromium-browser' })
    }
});
