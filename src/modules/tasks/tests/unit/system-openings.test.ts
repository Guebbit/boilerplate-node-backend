/**
 * @module
 * What each situation `tasks` itself owns opens — `src/modules/tasks/domain/system.ts`. Pure: no
 * mocks, no database. A module's own openers are tested beside the module that owns them.
 */

import { PERMISSION_SETS } from '@kernel/permissions';
import { TaskKind, TaskLinkType } from '@types';
import { clear, exportFailedOpening, openKeyOf, type SystemOpening } from '../../domain';

/** The instant openings are judged at. */
const NOW = new Date('2030-05-01T10:00:00Z');

describe('the openings', () => {
    const all: [string, SystemOpening][] = [
        ['export failed', exportFailedOpening({ userId: 'u1', exportId: 'e1' }, NOW)]
    ];

    it.each(all)('%s names its kind, its record and a declared route set', (_name, opening) => {
        expect(Object.values(TaskKind)).toContain(opening.kind);
        expect(PERMISSION_SETS.map((set) => set.name)).toContain(opening.routeSet);
        expect(openKeyOf(opening.kind, opening.link)).toBe(
            `${opening.kind}:${opening.link.type}:${opening.link.id}`
        );
    });

    it('routes a failed export to the set that erases', () => {
        expect(exportFailedOpening({ userId: 'u1', exportId: 'e1' }, NOW)).toMatchObject({
            routeSet: 'UserErasure',
            link: { type: TaskLinkType.export, id: 'e1' }
        });
    });

    it('ties the opening to its person, so export and erasure follow it', () => {
        expect(exportFailedOpening({ userId: 'u1', exportId: 'e1' }, NOW).subjectId).toBe('u1');
    });

    it.each(all)('%s falls due 72 hours after it opens', (_name, opening) => {
        expect(opening.dueAt.getTime() - NOW.getTime()).toBe(72 * 60 * 60 * 1000);
    });

    it('carries ids only, never an address or a name', () => {
        for (const [, opening] of all) expect(opening.message).not.toMatch(/@/);
    });
});

describe('clear — the system closes what the situation no longer owes', () => {
    it('resolves as cleared, stamps closedAt and drops the dedup key', () => {
        expect(clear(NOW)).toEqual({
            set: { status: 'resolved', resolution: 'cleared', closedAt: NOW },
            unset: ['openKey']
        });
    });
});
