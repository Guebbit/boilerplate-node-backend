// requires-module: example
/**
 * The `furnished` scenario: seed only. The fallback default on a tree with no `shop`, so what it
 * writes is what a core demo opens on — here, the `example` module's rows. Built with no Express
 * app at all, which is the proof it drives no history.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { buildScenario } from '@scenarios/index';
import { exampleModel } from '@modules/example/model';

setupTestDb();

describe('the `furnished` scenario', () => {
    it('seeds the example rows without an app, and pins no subject', async () => {
        const subjects = await buildScenario('furnished');

        const titles = await exampleModel.distinct('title');
        expect(titles).toContain('Welcome to the example module');
        expect(subjects).toEqual({});
    });
});
