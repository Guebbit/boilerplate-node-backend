// requires-module: notes
/**
 * The `furnished` scenario: seed only. The fallback default on a tree with no `shop`, so what it
 * writes is what a core demo opens on — here, the `note` module's rows. Built with no Express
 * app at all, which is the proof it drives no history.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { buildScenario } from '@scenarios/index';
import { noteModel } from '@modules/notes/model';
import { noteService } from '@modules/notes/services';
import { callerContextAs } from '@tests/callers';

setupTestDb();

describe('the `furnished` scenario', () => {
    it('seeds the note rows without an app, and pins no subject', async () => {
        const subjects = await buildScenario('furnished');

        const titles = await noteModel.distinct('title');
        expect(titles).toContain('Welcome to the notes module');
        expect(subjects).toEqual({});
    });

    it('lists its notes in a stable order: one creation date, so the id decides', async () => {
        await buildScenario('furnished');

        const { items } = await noteService.search({}, callerContextAs('admin', 'viewer'));
        const stored = await noteModel.find().lean();

        expect(items.map(({ id }) => id)).toEqual(
            stored
                .map(({ _id }) => String(_id))
                .toSorted()
                .toReversed()
        );
        expect(new Set(stored.map(({ createdAt }) => createdAt?.toISOString())).size).toBe(1);
    });
});
