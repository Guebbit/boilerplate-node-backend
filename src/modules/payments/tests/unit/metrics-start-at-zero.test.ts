/**
 * @module
 * The payments module's alert counters exist from boot, at 0, so an `increase()` alert sees the
 * first event after a restart. The kernel's own counters are in
 * `tests/unit/infrastructure/observability/metrics-registry.test.ts`.
 */

import { getPrometheusMetrics } from '@infrastructure/observability/metrics-registry';
import { connection } from '@infrastructure/runtime/database';

/** Drive `connection.readyState` without opening a database. */
const withReadyState = (state: number) => {
    Object.defineProperty(connection, 'readyState', {
        value: state,
        configurable: true
    });
};

describe('the payments alert counters', () => {
    it('start at 0, so an increase() alert sees the first event after a restart', async () => {
        await import('@modules/payments/metrics');
        await import('@modules/payments/audit');
        withReadyState(0);

        const metrics = await getPrometheusMetrics();

        // A module's own attack action is registered from its `audit.ts`, not named in the kernel.
        expect(metrics).toMatch(
            /^security_events_total\{event="security\.payment_webhook\.invalid_signature"\} 0$/m
        );
        expect(metrics).toMatch(/^payment_amount_mismatch_total\{field="amount"\} 0$/m);
        expect(metrics).toMatch(/^payment_webhook_dropped_total\{reason="unreadable"\} 0$/m);
    });
});
