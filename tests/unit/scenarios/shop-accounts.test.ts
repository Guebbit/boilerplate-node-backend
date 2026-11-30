// requires-module: account, shop
/**
 * @module
 * The shop's own demo account, `warehouse`: declared by the `shop` module, so its password variable
 * is not spelled out in `scenarios/config.ts` but derived from its name. This is where that
 * derivation is held to the documented name, `NODE_SEED_WAREHOUSE_PASSWORD`.
 */
import { SignupBody } from '@api/schemas.zod';
import { setEnvironment } from '@tests/environment';

/** What every password-setting endpoint enforces, reduced to a yes/no. */
const satisfiesPolicy = (password: string): boolean =>
    SignupBody.shape.password.safeParse(password).success;

/**
 * Reloads the module with the variable set as given, so the constants re-evaluate.
 * @param warehouse - the value of `NODE_SEED_WAREHOUSE_PASSWORD`; none unsets it
 */
const reloadWith = async (warehouse: string | undefined) => {
    setEnvironment({ NODE_SEED_WAREHOUSE_PASSWORD: warehouse });

    jest.resetModules();
    return import('@scenarios/accounts');
};

afterEach(() => {
    jest.resetModules();
});

describe('the warehouse demo account', () => {
    it('takes its password from NODE_SEED_WAREHOUSE_PASSWORD when that is set', async () => {
        const { seedCredentials } = await reloadWith('Env-Warehouse1!');

        expect(seedCredentials.warehouse.password).toBe('Env-Warehouse1!');
    });

    it('falls back to a password the policy accepts when the variable is unset', async () => {
        const { seedCredentials } = await reloadWith(undefined);

        expect(seedCredentials.warehouse.password).not.toBe('');
        expect(satisfiesPolicy(seedCredentials.warehouse.password)).toBe(true);
    });

    it('publishes its address and the authenticator secret every staff login carries', async () => {
        const { seedCredentials, SEED_STAFF_TOTP_SECRET } = await reloadWith(undefined);

        expect(seedCredentials.warehouse.email).toBe('warehouse@example.com');
        expect(seedCredentials.warehouse.totpSecret).toBe(SEED_STAFF_TOTP_SECRET);
    });
});
