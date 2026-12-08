/**
 * @module
 * The invoicing module's boot refusal: the operator's identity, which `site` leaves optional and
 * every invoice prints as the seller. Pure env reads, so the unit suite is enough.
 *
 * Driven through `assertModuleConfig` rather than by reading the manifest — the wiring is half
 * of what makes the check run at all. Every case sets `NODE_ENV` away from `test` first: the gate
 * short-circuits under the test environment, so a suite that left it alone would assert nothing.
 */
import { assertModuleConfig } from '@kernel/module-config';
import invoicingModule from '../../module';
import { withoutEnvironmentInThisFile, setEnvironment } from '@tests/environment';

/** The operator variables this module requires at boot, each with a value that satisfies its rule. */
const OPERATOR = {
    NODE_LEGAL_NAME: 'Guebbit Demo Shop Srl',
    NODE_LEGAL_STREET: 'Via Roma 1',
    NODE_LEGAL_CITY: 'Milano',
    NODE_LEGAL_ZIP: '20100',
    NODE_LEGAL_COUNTRY: 'IT'
} as const;

/** The names of {@link OPERATOR}, in declaration order. */
const OPERATOR_VARIABLES = Object.keys(OPERATOR) as (keyof typeof OPERATOR)[]; // `as`: Object.keys is string[]

withoutEnvironmentInThisFile(['NODE_ENV', ...OPERATOR_VARIABLES] as const);

/** A deployment that satisfies the check, for a case to break one thing in. */
const configure = (): void => {
    setEnvironment({ NODE_ENV: 'development' });
    setEnvironment(OPERATOR);
};

describe('the operator boot gate', () => {
    it.each(OPERATOR_VARIABLES)('refuses to boot with no %s', (name) => {
        configure();
        setEnvironment({ [name]: undefined });

        expect(() => assertModuleConfig([invoicingModule], [])).toThrow(
            new RegExp(`${name} is required with the invoicing module`)
        );
    });

    it('boots with all five set', () => {
        configure();

        expect(() => assertModuleConfig([invoicingModule], [])).not.toThrow();
    });
});
