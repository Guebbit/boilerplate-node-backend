/**
 * Contract tests for the `operator` member of `GET /config`: published once the deployment sets
 * the five required `NODE_LEGAL_*`, left out until then, and never half-built.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { setEnvironment, withoutEnvironmentInThisFile } from '@tests/environment';

/** The five variables an operator needs, each with a value that satisfies its rule. */
const REQUIRED = {
    NODE_LEGAL_NAME: 'Example S.r.l.',
    NODE_LEGAL_STREET: 'Via Roma 1',
    NODE_LEGAL_CITY: 'Milano',
    NODE_LEGAL_ZIP: '20100',
    NODE_LEGAL_COUNTRY: 'IT'
} as const;

withoutEnvironmentInThisFile([
    ...Object.keys(REQUIRED),
    'NODE_LEGAL_PHONE',
    'NODE_LEGAL_VAT_NUMBER',
    'NODE_LEGAL_TRADE_REGISTER',
    'NODE_LEGAL_REGISTRATION_NUMBER',
    'NODE_LEGAL_EMAIL'
] as const);

setupTestDb();

beforeEach(() => {
    // The kernel's own member of `GET /config`: the answer is a 500 without it.
    setEnvironment({ NODE_SUPPORT_EMAIL: 'support@example.com' });
});

describe('GET /config operator', () => {
    it('publishes who runs the site, phone included, once the five are set', async () => {
        setEnvironment(REQUIRED);
        setEnvironment({ NODE_LEGAL_PHONE: '+39 02 1234567' });

        const response = await api().get('/config');

        expect(response.status).toBe(200);
        expect(response.body.operator).toEqual({
            legalName: 'Example S.r.l.',
            street: 'Via Roma 1',
            city: 'Milano',
            zip: '20100',
            country: 'IT',
            email: expect.any(String),
            phone: '+39 02 1234567'
        });
    });

    it('leaves the optional operator fields out when unset, and the phone with them', async () => {
        setEnvironment(REQUIRED);

        const response = await api().get('/config');

        expect(response.status).toBe(200);
        expect(response.body.operator).not.toHaveProperty('phone');
        expect(response.body.operator).not.toHaveProperty('vatNumber');
    });

    it('answers 200 with no operator when none of the five is set', async () => {
        const response = await api().get('/config');

        expect(response.status).toBe(200);
        expect(response.body).not.toHaveProperty('operator');
    });

    it('answers 200 with no operator when only the city is unset', async () => {
        setEnvironment(REQUIRED);
        setEnvironment({ NODE_LEGAL_CITY: undefined });

        const response = await api().get('/config');

        expect(response.status).toBe(200);
        expect(response.body).not.toHaveProperty('operator');
    });
});
