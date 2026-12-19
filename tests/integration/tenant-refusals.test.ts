/**
 * @module
 * The marker `access` writes on a tenant-rule refusal and the one `audit-logs` filters on are the
 * same spelling: a moderator refused on an administrator's account leaves a stored audit row that
 * the platform operator's incident feed does not show. Real app, real audit sink.
 */

import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { auditLogRepository, AUDIT_SORT } from '@modules/audit-logs/repository';
import { auditLogService } from '@modules/audit-logs';
import { UNSCOPED } from '@infrastructure/persistence/create-repository';

setupTestDb();

/**
 * Polls until the sink has stored a row for `action`: the write is fire-and-forget, so the request
 * that caused it has already been answered.
 */
const waitForStored = async (action: string) => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
        const stored = await auditLogRepository.search({ action }, UNSCOPED, AUDIT_SORT);
        if (stored.items.length > 0) return stored.items;
        await new Promise((resolve) => {
            setTimeout(resolve, 20);
        });
    }
    throw new Error(`no ${action} row was ever stored`);
};

describe('a refusal that is the tenant’s own rule', () => {
    it('is stored with the marker and stays off the operator’s incident feed', async () => {
        const moderator = await authenticateAsRole('moderator');
        const admin = await authenticateAs('admin');

        const refused = await api()
            .patch(`/users/${String(admin.user._id)}`)
            .set('Authorization', moderator.bearer)
            .send({ website: 'https://taken-over.example.com' });
        const rows = await waitForStored('security.forbidden');
        const incidents = await auditLogService.searchIncidents({});

        expect(refused.status).toBe(403);
        expect(refused.body.errors[0].code).toBe('ROLE_MANAGEMENT_REQUIRED');
        expect(rows).toEqual([
            expect.objectContaining({
                metadata: expect.objectContaining({ reason: 'role_protected', tenantRule: true })
            })
        ]);
        expect(incidents.items.map((item) => item.action)).not.toContain('security.forbidden');
    });
});
