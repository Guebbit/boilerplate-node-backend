/**
 * @module
 * In any module: the analytics event names it fires, declared by augmenting the analytics port's
 * name map, so the app-wide union grows with the modules that are enabled.
 * Here: one event, `note_published`, fired when a publish lands.
 * Delete it if: the module reports nothing to analytics (and drop the `emitAnalyticsEvent` call).
 *
 * @see docs/understand/analytics.md#naming
 */

import { notesAnalyticsEvents } from './rules.generated';

/** The event names this module fires, generated from `rules.yaml`. */
export { notesAnalyticsEvents } from './rules.generated';

/** Registers this module's event names into the analytics port's app-wide union. */
declare module '@infrastructure/observability/analytics' {
    interface AnalyticsEventMap {
        notes: (typeof notesAnalyticsEvents)[keyof typeof notesAnalyticsEvents];
    }
}
