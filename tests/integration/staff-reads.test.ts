/**
 * @module
 * Staff opening someone else's record leaves `admin.<resource>.viewed`; a customer reading their
 * own, a staff member reading their own, and a list do not. Detail routes only, over real HTTP. The
 * shop's rows (orders, returns) are in `tests/integration/staff-reads-shop.test.ts`.
 */

import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { auditLogger } from '@infrastructure/adapters/logger';
import { auditLogRepository, AUDIT_SORT } from '@modules/audit-logs/repository';
import { credentialHolding, credentialOf } from '@tests/credentials';
import { createSystemTask, findAllTasks } from '@modules/tasks/tests/factories';
import { settleInlineExports } from '@modules/account/services/export';
import { requestAndDownloadExport } from '@tests/account-export';
import { emptyFileSandbox } from '@tests/file-sandbox';

setupTestDb();

/** One audit entry as the logger receives it. */
interface Entry {
    action: string;
    actorUserId?: string;
    targetType?: string;
    targetId?: string;
    subjectId?: string;
}

/** Spy on the audit emitter; each case reads what the flow recorded. */
let auditSpy: jest.SpyInstance;

beforeEach(() => {
    auditSpy = jest.spyOn(auditLogger, 'log').mockImplementation(() => auditLogger);
});

afterEach(() => {
    auditSpy.mockRestore();
    // The export test writes a file into the private store; a test removes every file it causes.
    return settleInlineExports().then(emptyFileSandbox);
});

/** The `*.viewed` entries recorded so far. */
const viewed = (): Entry[] =>
    auditSpy.mock.calls
        .map((call: unknown[]) => call[2] as Entry)
        .filter((entry) => /^admin\.\w+\.viewed$/.test(entry.action));

/** Polls until the sink has stored a staff read about `subjectId`: the write is not awaited by the request. */
const waitForStoredRead = async (subjectId: string): Promise<void> => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
        const stored = await auditLogRepository.search({ subject: subjectId }, {}, AUDIT_SORT);
        if (stored.items.length > 0) return;
        await new Promise((resolve) => {
            setTimeout(resolve, 20);
        });
    }
    throw new Error('the staff read was never stored');
};

describe('GET /users/{id}', () => {
    it("records an admin opening another account's detail", async () => {
        const customer = await authenticateAs('user');
        const admin = await authenticateAs('admin');
        auditSpy.mockClear();

        const response = await api()
            .get(`/users/${String(customer.user._id)}`)
            .set('Authorization', admin.bearer);

        expect(response.status).toBe(200);
        expect(viewed()).toEqual([
            expect.objectContaining({
                action: 'admin.user.viewed',
                actorUserId: String(admin.user._id),
                targetType: 'user',
                targetId: String(customer.user._id),
                subjectId: String(customer.user._id)
            })
        ]);
    });

    it('does not record an admin opening their own account', async () => {
        const admin = await authenticateAs('admin');
        auditSpy.mockClear();

        await api()
            .get(`/users/${String(admin.user._id)}`)
            .set('Authorization', admin.bearer);

        expect(viewed()).toEqual([]);
    });

    it('records a key opening the account of the person who minted it', async () => {
        const secret = await credentialHolding(['read:User']);
        const resolved = await credentialOf(secret);
        const minterId = resolved?.caller.id;
        auditSpy.mockClear();

        const response = await api()
            .get(`/users/${minterId}`)
            .set('Authorization', `Bearer ${secret}`);

        expect(response.status).toBe(200);
        expect(viewed()).toEqual([
            expect.objectContaining({ action: 'admin.user.viewed', targetId: minterId })
        ]);
    });

    it('does not record the list', async () => {
        const admin = await authenticateAs('admin');
        auditSpy.mockClear();

        await api().get('/users').set('Authorization', admin.bearer);

        expect(viewed()).toEqual([]);
    });
});

describe('GET /tasks/{id}', () => {
    it('records staff opening a visitor message, naming the task', async () => {
        const admin = await authenticateAs('admin');
        await api().post('/tasks').send({
            name: 'Ada Lovelace',
            email: 'ada@example.com',
            subject: 'Broken checkout',
            message: 'The checkout button does nothing on mobile.'
        });
        const [task] = await findAllTasks();
        auditSpy.mockClear();

        const response = await api()
            .get(`/tasks/${String(task._id)}`)
            .set('Authorization', admin.bearer);

        expect(response.status).toBe(200);
        // Filtered on the target: other staff reads of the same action may be target-less.
        expect(viewed().filter((entry) => entry.targetId === String(task._id))).toEqual([
            expect.objectContaining({
                action: 'admin.task.viewed',
                actorUserId: String(admin.user._id),
                targetType: 'task'
            })
        ]);
    });

    it('records nothing for a system task, which holds no visitor data', async () => {
        const admin = await authenticateAs('admin');
        const task = await createSystemTask();
        auditSpy.mockClear();

        const response = await api()
            .get(`/tasks/${String(task._id)}`)
            .set('Authorization', admin.bearer);

        expect(response.status).toBe(200);
        expect(viewed()).toEqual([]);
    });
});

describe('the person whose record staff opened', () => {
    it('finds the consultation in their own data export, with a purpose and no staff member', async () => {
        const customer = await authenticateAs('user');
        const admin = await authenticateAs('admin');
        await api()
            .get(`/users/${String(customer.user._id)}`)
            .set('Authorization', admin.bearer);
        // The audit write is fire-and-forget: wait until the row is stored before exporting.
        await waitForStoredRead(String(customer.user._id));

        const { data } = await requestAndDownloadExport(customer.bearer);

        const { consultations } = data as {
            consultations: { windowDays: number; entries: Record<string, string>[] };
        };
        expect(consultations.entries).toEqual([
            {
                timestamp: expect.any(String) as string,
                targetType: 'user',
                targetId: String(customer.user._id),
                purpose: 'handling your account'
            }
        ]);
        expect(JSON.stringify(consultations)).not.toContain(String(admin.user._id));
    });
});
