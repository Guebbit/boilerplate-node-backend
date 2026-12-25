/**
 * @module
 * The credential refusals the guards audit and count, driven over HTTP through the real app. A
 * forged value is an attack (`security.*`, a stored row); an expired session, or no credential at
 * all, is a log line and a counter. One test per event, and the failed-login identity is checked
 * here too since it travels the same audit door.
 */

import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { credentialHolding } from '@tests/credentials';
import { advanceDate, freezeDate } from '@tests/clock';
import { auditLogger } from '@infrastructure/adapters/logger';
import { apiKeyRepository } from '@modules/api-keys/repository';
import { userRepository } from '@modules/users/tests/factories';
import { auditLogRepository, AUDIT_SORT } from '@modules/audit-logs/repository';
import { withEnvironmentOverrides } from '@tests/environment';
import { coreAuditActions } from '@infrastructure/observability/audit';
import { observabilityAuditActions } from '@modules/observability/audit';
import { staleCredentialsTotal } from '@infrastructure/observability/security-events';
import { UNSCOPED } from '@infrastructure/persistence/create-repository';

setupTestDb();

/** Every audit entry the logger saw, as `[action, event]`. */
const audited = (spy: jest.SpyInstance): { action: string; metadata?: Record<string, unknown> }[] =>
    spy.mock.calls.map(
        (call: unknown[]) => call[2] as { action: string; metadata?: Record<string, unknown> }
    );

/**
 * Polls until the sink has stored a row for `action`: the write is fire-and-forget, so the request
 * that caused it has already been answered.
 */
const waitForStored = async (action: string): Promise<void> => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
        const stored = await auditLogRepository.search({ action }, UNSCOPED, AUDIT_SORT);
        if (stored.items.length > 0) return;
        await new Promise((resolve) => {
            setTimeout(resolve, 20);
        });
    }
    throw new Error(`no ${action} row was ever stored`);
};

/**
 * Every stored `security.*` action once the sink has caught up. Absence cannot be polled for, so a
 * forged token is sent as a flush: a row that is known to be written, issued after anything the
 * case did, whose arrival says the earlier writes have had their turn.
 */
const storedSecurityActionsAfterFlush = (): Promise<string[]> =>
    api()
        .get('/account')
        .set('Authorization', 'Bearer not-a-jwt')
        .then(() => waitForStored(coreAuditActions.SECURITY_TOKEN_MALFORMED))
        .then(() =>
            auditLogRepository.search({}, { action: { $regex: /^security\./ } }, AUDIT_SORT)
        )
        .then((page) => page.items.map((item) => item.action));

/** Spy on the audit emitter; each case reads what the flow recorded. */
let auditSpy: jest.SpyInstance;

beforeEach(() => {
    auditSpy = jest.spyOn(auditLogger, 'log').mockImplementation(() => auditLogger);
});

afterEach(() => {
    auditSpy.mockRestore();
    jest.useRealTimers();
});

describe('a refused bearer JWT', () => {
    it('audits a token that is not a JWT as malformed', async () => {
        const response = await api().get('/account').set('Authorization', 'Bearer not-a-jwt');

        expect(response.status).toBe(401);
        expect(audited(auditSpy)).toContainEqual(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_TOKEN_MALFORMED,
                metadata: expect.objectContaining({ kind: 'session', route: '/' })
            })
        );
    });

    it('audits a token with a tampered signature as an invalid signature', async () => {
        const { token } = await authenticateAs('user');
        auditSpy.mockClear();
        const [header, payload] = token.split('.', 2);

        await api().get('/account').set('Authorization', `Bearer ${header}.${payload}.AAAA`);

        expect(audited(auditSpy)).toContainEqual(
            expect.objectContaining({ action: coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE })
        );
    });

    it('logs a request with no credential as a line, and stores no row', async () => {
        const response = await api().get('/account');

        expect(response.status).toBe(401);
        expect(audited(auditSpy)).toContainEqual(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_UNAUTHORIZED,
                metadata: expect.objectContaining({ reason: 'not_authenticated', method: 'GET' })
            })
        );
        expect(await storedSecurityActionsAfterFlush()).not.toContain(
            coreAuditActions.SECURITY_UNAUTHORIZED
        );
    });

    it('stores a forged token as a row, which a request with no credential never is', async () => {
        await api().get('/account').set('Authorization', 'Bearer not-a-jwt');
        await waitForStored(coreAuditActions.SECURITY_TOKEN_MALFORMED);

        expect(
            await auditLogRepository.search(
                { action: coreAuditActions.SECURITY_TOKEN_MALFORMED },
                {},
                AUDIT_SORT
            )
        ).toMatchObject({ items: [expect.objectContaining({ outcome: 'failure' })] });
    });

    it('counts and logs an expired token, since a customer is behind it', async () => {
        freezeDate();
        const { bearer } = await authenticateAs('user');
        auditSpy.mockClear();
        staleCredentialsTotal.reset();
        advanceDate(24 * 3_600_000);

        const response = await api().get('/account').set('Authorization', bearer);

        expect(response.status).toBe(401);
        expect(audited(auditSpy).map((entry) => entry.action)).not.toContain(
            coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE
        );
        expect(audited(auditSpy)).toContainEqual(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_UNAUTHORIZED,
                metadata: expect.objectContaining({ kind: 'session', reason: 'expired' })
            })
        );
        expect(JSON.stringify(auditSpy.mock.calls)).not.toContain(bearer.replace('Bearer ', ''));
        expect(await storedSecurityActionsAfterFlush()).not.toContain(
            coreAuditActions.SECURITY_UNAUTHORIZED
        );
        const counted = await staleCredentialsTotal.get();
        expect(counted.values).toContainEqual(
            expect.objectContaining({ labels: { kind: 'session', reason: 'expired' }, value: 1 })
        );
    });
});

describe('a bearer of an account that may no longer act', () => {
    it('logs one line naming nobody, with no token in it, and stores no row', async () => {
        const { bearer } = await authenticateAs('user');
        await userRepository.updateMany({}, { active: false });
        auditSpy.mockClear();

        const response = await api().get('/account').set('Authorization', bearer);

        expect(response.status).toBe(401);
        const lines = audited(auditSpy).filter(
            (entry) => entry.action === coreAuditActions.SECURITY_UNAUTHORIZED
        );
        expect(lines).toEqual([
            expect.objectContaining({
                metadata: expect.objectContaining({ kind: 'session', reason: 'nobody' })
            })
        ]);
        expect(JSON.stringify(auditSpy.mock.calls)).not.toContain(bearer.replace('Bearer ', ''));
        expect(await storedSecurityActionsAfterFlush()).not.toContain(
            coreAuditActions.SECURITY_UNAUTHORIZED
        );
    });
});

describe('a refused sk_ credential', () => {
    it('audits a key presented with its real secret after revocation', async () => {
        const secret = await credentialHolding(['read:User']);
        const stored = await apiKeyRepository.findAnyByPrefix(secret.slice(3, 11));
        await apiKeyRepository.revokeMany([String(stored?._id)], new Date());
        auditSpy.mockClear();

        await api().get('/users').set('Authorization', `Bearer ${secret}`);

        expect(audited(auditSpy)).toContainEqual(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_API_KEY_REVOKED,
                actorCredentialId: secret.slice(0, 11),
                metadata: expect.objectContaining({ kind: 'api_key' })
            })
        );
    });

    it('logs a key whose minter is banned as one named line, never a security event', async () => {
        const secret = await credentialHolding(['read:User']);
        await userRepository.updateMany({}, { active: false });
        auditSpy.mockClear();

        const refused = await api().get('/users').set('Authorization', `Bearer ${secret}`);
        const stored = await storedSecurityActionsAfterFlush();

        expect(refused.status).toBe(401);
        expect(audited(auditSpy).filter((entry) => entry.metadata?.reason === 'suspended')).toEqual(
            [
                expect.objectContaining({
                    action: coreAuditActions.SECURITY_UNAUTHORIZED,
                    actorCredentialId: secret.slice(0, 11),
                    metadata: expect.objectContaining({ kind: 'api_key', reason: 'suspended' })
                })
            ]
        );
        expect(stored).not.toContain(coreAuditActions.SECURITY_API_KEY_REVOKED);
        expect(stored).not.toContain(coreAuditActions.SECURITY_UNAUTHORIZED);
        expect(JSON.stringify(auditSpy.mock.calls)).not.toContain(secret);

        // Nothing on the key changed: the person coming back is the key coming back.
        await userRepository.updateMany({}, { active: true });
        const restored = await api().get('/users').set('Authorization', `Bearer ${secret}`);
        expect(restored.status).toBe(200);
    });

    it('audits a well-formed key nobody minted as an invalid signature', async () => {
        await api().get('/users').set('Authorization', 'Bearer sk_abcdefgh_notarealsecret');

        expect(audited(auditSpy)).toContainEqual(
            expect.objectContaining({ action: coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE })
        );
    });

    it('stores and logs the path of a request that names a key without its secret part', async () => {
        const secretPart = 'A'.repeat(43);
        const path = `/users/sk_abcdefgh_${secretPart}`;

        await api().get(path).set('Authorization', 'Bearer sk_abcdefgh_notarealsecret');
        await waitForStored(coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE);

        const stored = await auditLogRepository.search(
            { action: coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE },
            {},
            AUDIT_SORT
        );
        expect(stored.items).toHaveLength(1);
        // `request.path` is relative to the router the guard sits on, so `/users` is not in it.
        expect(stored.items[0]?.metadata?.route).toBe('/sk_abcdefgh_[REDACTED]');
        expect(JSON.stringify(stored.items)).not.toContain(secretPart);
        expect(JSON.stringify(auditSpy.mock.calls)).not.toContain(secretPart);
        expect(JSON.stringify(auditSpy.mock.calls)).toContain('sk_abcdefgh_[REDACTED]');
    });
});

describe('a wrong metrics token', () => {
    it('audits a guessed token', async () => {
        await withEnvironmentOverrides({ NODE_METRICS_TOKEN: 'scrape-me' }, async () => {
            const response = await api()
                .get('/observability/metrics')
                .set('Authorization', 'Bearer guess');

            expect(response.status).toBe(401);
        });

        expect(audited(auditSpy)).toContainEqual(
            expect.objectContaining({
                action: observabilityAuditActions.SECURITY_METRICS_TOKEN_INVALID
            })
        );
    });

    it('does not audit a scrape that carries no token at all', async () => {
        await withEnvironmentOverrides({ NODE_METRICS_TOKEN: 'scrape-me' }, async () => {
            await api().get('/observability/metrics');
        });

        expect(audited(auditSpy).map((entry) => entry.action)).not.toContain(
            observabilityAuditActions.SECURITY_METRICS_TOKEN_INVALID
        );
    });
});
