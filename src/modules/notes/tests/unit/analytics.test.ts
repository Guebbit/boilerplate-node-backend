/**
 * @module
 * The analytics vocabulary this module emits, pinned string by string: the constant's name is
 * refactored freely, but the string is what Umami keys its series on.
 */

import type { AnalyticsEventMap } from '@infrastructure/observability/analytics';
import { notesAnalyticsEvents } from '../../analytics';

describe('the note analytics vocabulary', () => {
    it('spells every event exactly as the dashboards expect', () => {
        expect(notesAnalyticsEvents).toEqual({ NOTE_PUBLISHED: 'note_published' });
    });

    /**
     * The `declare module` augmentation is what puts these into the app-wide union; checked at
     * type-check time, since dropping it still compiles on its own.
     */
    it('registers its events in the app-wide union', () => {
        const event: AnalyticsEventMap['notes'] = notesAnalyticsEvents.NOTE_PUBLISHED;

        expect(event).toBe('note_published');
    });
});
