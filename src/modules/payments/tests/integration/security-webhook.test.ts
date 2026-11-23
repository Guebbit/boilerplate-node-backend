/**
 * @module
 * The payment webhook's refusals, driven over HTTP through the real app: a signature that does not
 * verify is an attack (`security.*`); a correctly signed body that will not parse is a log line.
 * The generic credential refusals live in `tests/integration/security-events.test.ts`.
 */

import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { auditLogger } from '@infrastructure/adapters/logger';
import { signWebhookPayload, WEBHOOK_SIGNATURE_HEADER } from '@modules/payments/providers';
import { paymentsAuditActions } from '@modules/payments/audit';

setupTestDb();

/** Every audit entry the logger saw. */
const audited = (spy: jest.SpyInstance): { action: string; metadata?: Record<string, unknown> }[] =>
    spy.mock.calls.map(
        (call: unknown[]) => call[2] as { action: string; metadata?: Record<string, unknown> }
    );

/** Spy on the audit emitter; each case reads what the flow recorded. */
let auditSpy: jest.SpyInstance;

beforeEach(() => {
    auditSpy = jest.spyOn(auditLogger, 'log').mockImplementation(() => auditLogger);
});

afterEach(() => {
    auditSpy.mockRestore();
});

/** Posts `body` with the given signature header value. */
const deliver = (body: string, signature: string) =>
    api()
        .post('/payments/webhook/fake')
        .set('Content-Type', 'application/json')
        .set(WEBHOOK_SIGNATURE_HEADER, signature)
        .send(body);

describe('a refused payment webhook', () => {
    it('audits a signature that does not verify', async () => {
        const body = JSON.stringify({ id: 'evt_1', providerRef: 'x', status: 'succeeded' });
        const forged = signWebhookPayload(JSON.stringify({ tampered: true }));

        const response = await deliver(body, forged);

        expect(response.status).toBe(400);
        expect(audited(auditSpy)).toContainEqual(
            expect.objectContaining({
                action: paymentsAuditActions.SECURITY_PAYMENT_WEBHOOK_INVALID_SIGNATURE,
                metadata: expect.objectContaining({ reason: 'Signature does not match' })
            })
        );
    });

    it('audits a header that is not a signature at all', async () => {
        await deliver('{}', 'garbage');

        expect(audited(auditSpy)).toContainEqual(
            expect.objectContaining({
                action: paymentsAuditActions.SECURITY_PAYMENT_WEBHOOK_INVALID_SIGNATURE
            })
        );
    });

    it('leaves a correctly signed but unparseable body to the log', async () => {
        const body = 'not json';

        const response = await deliver(body, signWebhookPayload(body));

        expect(response.status).toBe(400);
        expect(audited(auditSpy).map((entry) => entry.action)).not.toContain(
            paymentsAuditActions.SECURITY_PAYMENT_WEBHOOK_INVALID_SIGNATURE
        );
    });
});
