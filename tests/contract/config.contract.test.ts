/**
 * Contract tests for `GET /config` — the one public answer a client boots from. It carries
 * the kernel's part, the support address, plus each module's member; `site`'s `operator` only once
 * set (`src/modules/site/tests/contract/operator.contract.test.ts`).
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { setEnvironment, withoutEnvironmentInThisFile } from '@tests/environment';

withoutEnvironmentInThisFile([
    'NODE_LEGAL_NAME',
    'NODE_LEGAL_STREET',
    'NODE_LEGAL_CITY',
    'NODE_LEGAL_ZIP',
    'NODE_LEGAL_COUNTRY'
] as const);

setupTestDb();

describe('GET /config', () => {
    it('answers with no credential', async () => {
        const response = await api().get('/config');

        expect(response.status).toBe(200);
        expect(Object.keys(response.body)).toEqual(['supportEmail']);
    });

    it('publishes the support address the contact page shows', async () => {
        setEnvironment({ NODE_SUPPORT_EMAIL: 'help@app.example' });

        const response = await api().get('/config');

        expect(response.body.supportEmail).toBe('help@app.example');
    });

    it('is publicly cacheable for a short while, since nothing in it is live per request', async () => {
        const response = await api().get('/config');

        expect(response.headers['cache-control']).toBe('public, max-age=60');
    });
});
