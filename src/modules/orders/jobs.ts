/**
 * @module
 * The scheduled jobs `orders` owns: the retention scrub and the nightly reduction of expired
 * purchase holds.
 *
 * @see docs/reference/ops.md#scheduled-jobs
 */

import type { JobDeclaration } from '@kernel/registry';
import { ordersJobData } from './jobs.generated';
import { anonymizeDueOrders } from './services/retention';
import { scrubTimelineText } from './services/timeline';
import { reapExpiredPurchaseHolds } from './services/purchase-hold-records';
import { logger } from '@infrastructure/adapters/logger';
import { MINUTE_MS } from '@domain-primitives/time';

/** The jobs `orders` owns. */
export const ordersJobs: readonly JobDeclaration[] = [
    {
        ...ordersJobData.reapOrders,
        /** Resolves how many orders were anonymized — the demo profile's job lever reports it. */
        run: () =>
            anonymizeDueOrders().then((anonymized) => scrubTimelineText().then(() => anonymized))
    },
    {
        ...ordersJobData.reapPurchaseHolds,
        run: () =>
            reapExpiredPurchaseHolds().then((reduced) => {
                logger.info({ message: 'Purchase holds reaped.', holdsReduced: reduced });
                return { reduced };
            }),
        lease: { ttlMs: 15 * MINUTE_MS }
    }
];
