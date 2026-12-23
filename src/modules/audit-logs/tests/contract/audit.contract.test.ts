/**
 * @module
 * Contract tests for `GET /audit` and `GET /account/consultations`, the routes this module owns. `authenticateAs` only spells
 * `owner`/`user`, so callers here log in directly as the two roles the endpoint actually
 * distinguishes: a holder of `read:AuditLog` and one who never gets past the guard.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, loginBearer } from '@tests/http';
import { createUser } from '@modules/users/tests/factories';
import { credentialHolding, personalTokenHolding } from '@tests/credentials';
import { auditLogRepository } from '@modules/audit-logs/repository';

setupTestDb();

/**
 * Create a user in the given preset role and log them in through the real `POST /account/login`
 * route — same flow as `authenticateAs`, for a role that helper does not spell.
 */
const authenticateInRole = async (role: string) => {
    const user = await createUser({ verifiedAt: new Date() }, role);
    return { user, bearer: await loginBearer(user.email) };
};

describe('GET /audit', () => {
    it('matches the contract for an admin, filtered by actor and target', async () => {
        const { user, bearer } = await authenticateInRole('admin');
        await auditLogRepository.create({
            actorUserId: String(user._id),
            actorRole: 'user',
            actorScope: 'tenant',
            actorRoleName: 'admin',
            action: 'admin.user.banned',
            outcome: 'success',
            targetType: 'user',
            targetId: 'target-9',
            timestamp: new Date(),
            level: 'info'
        });

        const response = await api()
            .get(`/audit?actor=${String(user._id)}&target=target-9`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0].actorRoleName).toBe('admin');
    });

    it('finds the rows about one person when `subject` is typed in capitals', async () => {
        const { user, bearer } = await authenticateInRole('admin');
        const subject = String(user._id);
        await auditLogRepository.create({
            actorUserId: subject,
            actorRole: 'user',
            actorScope: 'tenant',
            action: 'security.forbidden',
            outcome: 'failure',
            subjectId: subject,
            timestamp: new Date(),
            level: 'warn'
        });
        // A letterless id would pass untouched and prove nothing.
        expect(subject.toUpperCase()).not.toBe(subject);

        const response = await api()
            .get(`/audit?subject=${subject.toUpperCase()}`)
            .set('Authorization', bearer);

        const stranger = await api()
            .get(`/audit?subject=${'f'.repeat(24)}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        // The page and its count are separate reads: both must find the row.
        expect(response.body.meta.totalItems).toBe(1);
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0].action).toBe('security.forbidden');
        expect(stranger.body.items).toHaveLength(0);
    });

    it('compares an action as written, in the page and the total', async () => {
        const { user, bearer } = await authenticateInRole('admin');
        await auditLogRepository.create({
            actorUserId: String(user._id),
            actorRole: 'user',
            actorScope: 'tenant',
            action: 'admin.user.banned',
            outcome: 'success',
            timestamp: new Date(),
            level: 'info'
        });

        const control = await api()
            .get('/audit?action=admin.user.banned')
            .set('Authorization', bearer);
        const capitals = await api()
            .get('/audit?action=ADMIN.USER.BANNED')
            .set('Authorization', bearer);

        expect([control.body.items.length, control.body.meta.totalItems]).toEqual([1, 1]);
        expect([capitals.body.items.length, capitals.body.meta.totalItems]).toEqual([0, 0]);
    });

    it('answers only the rows one API key made when filtered by `credential`', async () => {
        const { user, bearer } = await authenticateInRole('admin');
        const entry = {
            actorUserId: String(user._id),
            actorRole: 'user' as const,
            actorScope: 'tenant' as const,
            action: 'admin.user.banned',
            outcome: 'success' as const,
            timestamp: new Date(),
            level: 'info' as const
        };
        await auditLogRepository.create({ ...entry, actorCredentialId: 'sk_a1b2c3d4' });
        await auditLogRepository.create({ ...entry, actorCredentialId: 'sk_zzzzzzzz' });
        await auditLogRepository.create(entry);

        const response = await api()
            .get('/audit?credential=sk_a1b2c3d4')
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0].actorCredentialId).toBe('sk_a1b2c3d4');
    });

    it('422s a whole API key in `credential`: the filter takes its public name, 11 characters', async () => {
        const { bearer } = await authenticateInRole('admin');
        const wholeKey = `sk_a1b2c3d4_${'x'.repeat(43)}`;

        const response = await api()
            .get(`/audit?credential=${wholeKey}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('422s a repeated `credential` instead of silently picking one key', async () => {
        const { bearer } = await authenticateInRole('admin');

        const response = await api()
            .get('/audit?credential=sk_a1b2c3d4&credential=sk_zzzzzzzz')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('422s a repeated scalar filter instead of silently picking one entry', async () => {
        const { bearer } = await authenticateInRole('admin');

        const response = await api()
            .get('/audit?since=2026-01-01T00:00:00Z&since=2026-02-01T00:00:00Z')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('422s a since filter that is not a valid timestamp', async () => {
        const { bearer } = await authenticateInRole('admin');

        const response = await api().get('/audit?since=not-a-date').set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('422s a since filter that is date-only, missing the required time', async () => {
        const { bearer } = await authenticateInRole('admin');

        const response = await api().get('/audit?since=2026-01-01').set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('answers only the older row when `until` is given', async () => {
        const { user, bearer } = await authenticateInRole('admin');
        const entry = {
            actorUserId: String(user._id),
            actorRole: 'user' as const,
            actorScope: 'tenant' as const,
            action: 'admin.user.banned',
            outcome: 'success' as const,
            level: 'info' as const
        };
        // Instants from now, never fixed dates: the TTL index drops a row older than the retention.
        const hour = 60 * 60 * 1000;
        const older = new Date(Date.now() - 3 * hour);
        const until = new Date(Date.now() - 2 * hour);
        await auditLogRepository.create({ ...entry, timestamp: older });
        await auditLogRepository.create({ ...entry, timestamp: new Date(Date.now() - hour) });

        const response = await api()
            .get(`/audit?until=${until.toISOString()}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0].timestamp).toBe(older.toISOString());
    });

    it('422s a repeated `until` instead of silently picking one bound', async () => {
        const { bearer } = await authenticateInRole('admin');

        const response = await api()
            .get('/audit?until=2026-01-01T00:00:00Z&until=2026-02-01T00:00:00Z')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('422s an `until` that is date-only, missing the required time', async () => {
        const { bearer } = await authenticateInRole('admin');

        const response = await api().get('/audit?until=2026-01-01').set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('422s an outcome outside success/failure instead of matching every row', async () => {
        const { user, bearer } = await authenticateInRole('admin');
        await auditLogRepository.create({
            actorUserId: String(user._id),
            actorRole: 'user',
            actorScope: 'tenant',
            actorRoleName: 'admin',
            action: 'admin.user.banned',
            outcome: 'success',
            timestamp: new Date(),
            level: 'info'
        });

        const response = await api().get('/audit?outcome=bogus').set('Authorization', bearer);

        expect(response.status).toBe(422);
    });
});

/** One staff read of `subject`'s record, the row the person's own list is made of. */
const seedConsultation = (subject: string) =>
    auditLogRepository.create({
        actorUserId: 'staff-1',
        actorRole: 'admin',
        actorScope: 'tenant',
        actorRoleName: 'admin',
        action: 'admin.user.viewed',
        outcome: 'success',
        targetType: 'user',
        targetId: subject,
        subjectId: subject,
        timestamp: new Date(),
        level: 'info'
    });

describe('GET /account/consultations', () => {
    it('answers the four keys of a consultation and nothing that names the staff member', async () => {
        const customer = await authenticateAs('user');
        const staff = await authenticateAs('admin');
        const subject = String(customer.user._id);
        await auditLogRepository.create({
            actorUserId: String(staff.user._id),
            actorRole: 'admin',
            actorScope: 'tenant',
            actorRoleName: 'admin',
            actorCredentialId: 'sk_a1b2c3d4',
            action: 'admin.user.viewed',
            outcome: 'success',
            targetType: 'user',
            targetId: subject,
            subjectId: subject,
            ip: '203.0.113.77',
            userAgent: 'staff-browser/9',
            timestamp: new Date(),
            level: 'info'
        });

        const response = await api()
            .get('/account/consultations')
            .set('Authorization', customer.bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
        expect(Object.keys(response.body.items[0]).toSorted()).toEqual([
            'purpose',
            'targetId',
            'targetType',
            'timestamp'
        ]);
        expect(response.body.windowDays).toBeGreaterThan(0);
        for (const hidden of [
            String(staff.user._id),
            'sk_a1b2c3d4',
            '203.0.113.77',
            'staff-browser/9'
        ])
            expect(JSON.stringify(response.body)).not.toContain(hidden);
    });

    it('422s a page size of zero', async () => {
        const customer = await authenticateAs('user');

        const response = await api()
            .get('/account/consultations?pageSize=0')
            .set('Authorization', customer.bearer);

        expect(response.status).toBe(422);
    });

    it('401s an API key: the list is a person’s, not a machine’s', async () => {
        const secret = await credentialHolding(['read:AuditLog']);

        const response = await api()
            .get('/account/consultations')
            .set('Authorization', `Bearer ${secret}`);

        expect(response.status).toBe(401);
    });

    it.each(['customer', 'admin'])(
        'answers a %s’s personal token holding read:Account with its owner’s consultations only',
        async (role) => {
            const owner = await personalTokenHolding(['read:Account'], role);
            const stranger = await authenticateAs('user');
            await seedConsultation(owner.userId);
            await seedConsultation(String(stranger.user._id));

            const response = await api()
                .get('/account/consultations')
                .set('Authorization', `Bearer ${owner.secret}`);

            expect(response.status).toBe(200);
            expect(response.body.items.map((row: { targetId: string }) => row.targetId)).toEqual([
                owner.userId
            ]);
        }
    );

    it('403s a personal token that holds another rule, after that rule worked', async () => {
        const token = await personalTokenHolding(['read:Note'], 'editor');
        const passing = await api().get('/notes/').set('Authorization', `Bearer ${token.secret}`);
        expect(passing.status).toBe(200);

        const response = await api()
            .get('/account/consultations')
            .set('Authorization', `Bearer ${token.secret}`);

        expect(response.status).toBe(403);
    });
});
