/**
 * Contract tests for `GET /config` — the one public answer a client boots from. On the empty tier
 * it carries the kernel's part only, the support address: no module adds a member to it.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { setEnvironment } from '@tests/environment';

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
