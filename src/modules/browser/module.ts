/**
 * @module
 * Browser: the headless Chromium the app launches to print HTML as a PDF. No routes and no
 * persistence; the config slice is its boot gate, and `settle` is its shutdown step.
 *
 * @see docs/modules/browser.md#shutdown
 */

import type { AppModule } from '@kernel/registry';
import { browserConfig } from './config';
import { settleRenders } from './services/pdf';

/** This module's manifest entry: the binary path, and waiting for renders at shutdown. */
export default {
    name: 'browser',
    config: [browserConfig.slice],
    /** A process that exits mid-render would orphan its Chromium and leave its profile on disk. */
    settle: settleRenders,
    /** No collection: a render is transient and holds no stored data of its own. */
    personalData: 'none'
} satisfies AppModule;
