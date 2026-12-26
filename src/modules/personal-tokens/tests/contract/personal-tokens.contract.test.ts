/**
 * @module
 * Contract tests for the personal-token routes: every response over `api()` is judged against the
 * bundled `openapi.yaml` by `@tests/contract`, the ones a case only uses for setup included.
 */

import '@tests/contract';
import { api, authenticateAsRole } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { accessService, DEPLOYMENT_TENANT_SLUG } from '@modules/access';
import { DAY_MS } from '@domain-primitives/time';
import { personalTokensModule } from '../factories';

setupTestDb();
personalTokensModule.onRegistered?.();

beforeEach(async () => {
    await accessService.ensureTenant(DEPLOYMENT_TENANT_SLUG, 'Personal tokens contract site');
});

describe('the personal-token routes', () => {
    it('create, list, read and revoke answer what the contract declares', async () => {
        const { bearer } = await authenticateAsRole('manager');

        const created = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send({
                name: 'contract script',
                permissions: ['read:Note'],
                expiresAt: new Date(Date.now() + 7 * DAY_MS).toISOString()
            });
        const list = await api().get('/account/personal-tokens').set('Authorization', bearer);
        const one = await api()
            .get(`/account/personal-tokens/${created.body.id as string}`)
            .set('Authorization', bearer);
        const missing = await api()
            .get('/account/personal-tokens/507f1f77bcf86cd799439011')
            .set('Authorization', bearer);
        const revoked = await api()
            .delete(`/account/personal-tokens/${created.body.id as string}`)
            .set('Authorization', bearer);
        const options = await api()
            .get('/account/personal-tokens/options')
            .set('Authorization', bearer);

        expect([created.status, list.status, one.status, missing.status, revoked.status]).toEqual([
            201, 200, 200, 404, 204
        ]);
        expect(created.headers.location).toBe(
            `/account/personal-tokens/${created.body.id as string}`
        );
        // The one-time secret is never kept by a cache.
        expect(created.headers['cache-control']).toBe('no-store');
        expect(options.status).toBe(200);
        // The latest expiry is on the options read, not on the lists.
        expect(list.body).not.toHaveProperty('maxExpiresAt');
    });

    it('the staff list and revoke answer what the contract declares', async () => {
        const admin = await authenticateAsRole('admin');
        const created = await api()
            .post('/account/personal-tokens')
            .set('Authorization', admin.bearer)
            .send({
                name: 'staff contract',
                permissions: ['read:Note'],
                expiresAt: new Date(Date.now() + 7 * DAY_MS).toISOString()
            });

        const list = await api().get('/personal-tokens').set('Authorization', admin.bearer);
        const revoked = await api()
            .delete(`/personal-tokens/${created.body.id as string}`)
            .set('Authorization', admin.bearer);
        const missing = await api()
            .delete('/personal-tokens/507f1f77bcf86cd799439011')
            .set('Authorization', admin.bearer);

        expect([created.status, list.status, revoked.status, missing.status]).toEqual([
            201, 200, 204, 404
        ]);
        expect(list.body.items[0].owner).toMatchObject({ id: admin.user.id });
        expect(list.body).not.toHaveProperty('maxExpiresAt');
    });
});
