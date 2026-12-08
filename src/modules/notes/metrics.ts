/**
 * @module
 * In any module: the Prometheus counters it owns, registered on the shared registry.
 * Here: how many notes were created.
 * Delete it if: the module counts nothing (and drop the `.inc()` call).
 *
 * @see docs/understand/observability-layer.md#the-layer-in-one-table
 */

import { Counter } from 'prom-client';
import { metricsRegistry } from '@infrastructure/observability/metrics-registry';

/** Notes created. The one number that says whether anyone is using the module at all. */
export const noteCreatedTotal = new Counter({
    // Prometheus naming: `<domain>_<subject>_total` for a counter.
    name: 'note_created_total',
    help: 'Total notes created.',
    registers: [metricsRegistry]
});
