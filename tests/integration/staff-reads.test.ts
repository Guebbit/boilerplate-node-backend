/**
 * @module
 * Staff opening someone else's record leaves `admin.<resource>.viewed`; a customer reading their
 * own, a staff member reading their own, and a list do not. Detail routes only, over real HTTP. The
 * shop's rows (orders, returns, tasks) are in `tests/integration/staff-reads-shop.test.ts`.
 */

import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { auditLogger } from '@infrastructure/adapters/logger';
import { auditLogRepository, AUDIT_SORT } from '@modules/audit-logs/repository';
import { credentialHolding, credentialOf } from '@tests/credentials';
import { settleInlineExports } from '@modules/account/services/export';
import { requestAndDownloadExport } from '@tests/account-export';
import { emptyFileSandbox } from '@tests/file-sandbox';
import { UNSCOPED } from '@infrastructure/persistence/create-repository';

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
        const stored = await auditLogRepository.search(
            { subject: subjectId },
            UNSCOPED,
            AUDIT_SORT
        );
        if (stored.items.length > 0) return;
        await new Promise((resolve) => {
            setTimeout(resolve, 20);
        });
    }
    throw new Error('the staff read was never stored');
};

/** Polls until a row with `action` is stored, whatever its subject, and returns it. */
const waitForStoredAction = async (action: string) => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
        const stored = await auditLogRepository.search({ action }, UNSCOPED, AUDIT_SORT);
        const [first] = stored.items;
        if (first) return first;
        await new Promise((resolve) => {
            setTimeout(resolve, 20);
        });
    }
    throw new Error(`no ${action} row was ever stored`);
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

    it('records a customer opened by an id typed in capitals under the stored spelling', async () => {
        const customer = await authenticateAs('user');
        const admin = await authenticateAs('admin');
        const id = String(customer.user._id);
        // A letterless id would pass untouched and prove nothing.
        expect(id.toUpperCase()).not.toBe(id);
        auditSpy.mockClear();

        const response = await api()
            .get(`/users/${id.toUpperCase()}`)
            .set('Authorization', admin.bearer);

        expect(response.status).toBe(200);
        expect(viewed()).toEqual([
            expect.objectContaining({ action: 'admin.user.viewed', targetId: id, subjectId: id })
        ]);
    });

    it('does not record an admin opening their own account typed in capitals', async () => {
        const admin = await authenticateAs('admin');
        const id = String(admin.user._id);
        expect(id.toUpperCase()).not.toBe(id);
        auditSpy.mockClear();

        const response = await api()
            .get(`/users/${id.toUpperCase()}`)
            .set('Authorization', admin.bearer);

        expect(response.status).toBe(200);
        expect(viewed()).toEqual([]);
    });

    it('does not record the list', async () => {
        const admin = await authenticateAs('admin');
        auditSpy.mockClear();

        await api().get('/users').set('Authorization', admin.bearer);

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

    it('lists the consultation on the person’s own screen, and not another person’s or a staff member’s own read', async () => {
        const customer = await authenticateAs('user');
        const other = await authenticateAsRole('customer');
        const admin = await authenticateAs('admin');
        await api()
            .get(`/users/${String(customer.user._id)}`)
            .set('Authorization', admin.bearer);
        await waitForStoredRead(String(customer.user._id));

        const own = await api().get('/account/consultations').set('Authorization', customer.bearer);
        const foreign = await api()
            .get('/account/consultations')
            .set('Authorization', other.bearer);
        // A staff account (it holds `display:User`) reading its own record is not a consultation of it.
        const ownRead = await api()
            .get(`/users/${String(admin.user._id)}`)
            .set('Authorization', admin.bearer);
        const staffList = await api()
            .get('/account/consultations')
            .set('Authorization', admin.bearer);

        expect(own.body.items).toEqual([
            {
                timestamp: expect.any(String) as string,
                targetType: 'user',
                targetId: String(customer.user._id),
                purpose: 'handling your account'
            }
        ]);
        expect(foreign.body.items).toEqual([]);
        expect(ownRead.status).toBe(200);
        expect(viewed().filter((entry) => entry.subjectId === String(admin.user._id))).toEqual([]);
        expect(staffList.body.items).toEqual([]);
    });

    it('finds a consultation made through an id typed in capitals', async () => {
        const customer = await authenticateAs('user');
        const admin = await authenticateAs('admin');
        const id = String(customer.user._id);
        expect(id.toUpperCase()).not.toBe(id);
        await api().get(`/users/${id.toUpperCase()}`).set('Authorization', admin.bearer);
        // Wait for the stored row by its action, so a wrong spelling fails on its value, not on a timeout.
        const stored = await waitForStoredAction('admin.user.viewed');
        expect(stored.subjectId).toBe(id);

        const { data } = await requestAndDownloadExport(customer.bearer);

        const { consultations } = data as { consultations: { entries: Record<string, string>[] } };
        expect(consultations.entries).toEqual([expect.objectContaining({ targetId: id })]);
    });
});
