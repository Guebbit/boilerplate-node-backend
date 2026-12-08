/**
 * @module
 * Who runs the site, read live off `siteConfig`: the provider identity a visitor is entitled to
 * (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `GET /config` publishes it; other modules print it.
 *
 * @see docs/modules/site.md#operator-identity
 */

import { ConfigError } from '@infrastructure/config/define';
import { supportEmail } from '@infrastructure/adapters/config';
import type { Environment } from '@infrastructure/config/store';
import type { Operator } from '@types';
import { siteConfig } from '../config';

/**
 * A required variable's value. `NODE_ENV=test` skips the boot check, so a suite that forgot to
 * set one gets this refusal instead of a silent `undefined` on a legal notice.
 * @param value - what the slice parsed
 * @throws {ConfigError} when it is unset
 */
const requiredValue = (name: string, value: string | undefined): string => {
    if (value === undefined)
        throw new ConfigError(`Invalid configuration (site): ${name} is required`);
    return value;
};

/**
 * The operator's identity: every required field present, the optional ones only when set.
 * @returns the identity, as `GET /config` publishes it
 * @throws {ConfigError} when a required variable is unset (only possible under `NODE_ENV=test`)
 */
export const operatorIdentity = (): Operator => {
    const config = siteConfig();
    const vatNumber = config.NODE_LEGAL_VAT_NUMBER;
    const tradeRegister = config.NODE_LEGAL_TRADE_REGISTER;
    const registrationNumber = config.NODE_LEGAL_REGISTRATION_NUMBER;
    const phone = config.NODE_LEGAL_PHONE;
    return {
        legalName: requiredValue('NODE_LEGAL_NAME', config.NODE_LEGAL_NAME),
        ...(vatNumber ? { vatNumber } : {}),
        ...(tradeRegister ? { tradeRegister } : {}),
        ...(registrationNumber ? { registrationNumber } : {}),
        street: requiredValue('NODE_LEGAL_STREET', config.NODE_LEGAL_STREET),
        city: requiredValue('NODE_LEGAL_CITY', config.NODE_LEGAL_CITY),
        zip: requiredValue('NODE_LEGAL_ZIP', config.NODE_LEGAL_ZIP),
        country: requiredValue('NODE_LEGAL_COUNTRY', config.NODE_LEGAL_COUNTRY),
        email: config.NODE_LEGAL_EMAIL ?? supportEmail(),
        ...(phone ? { phone } : {})
    };
};

/**
 * The five variables that make an operator: name and postal address (e-Commerce Directive
 * Art. 5(1)(a)-(c), GDPR Art. 13(1)(a)). The country is the fifth; `operatorIdentity()` refuses
 * without all of them.
 */
const REQUIRED = [
    'NODE_LEGAL_NAME',
    'NODE_LEGAL_STREET',
    'NODE_LEGAL_CITY',
    'NODE_LEGAL_ZIP',
    'NODE_LEGAL_COUNTRY'
] as const;

/**
 * The operator's identity when the deployment has set the five required variables.
 * @returns the identity, or `undefined` while any of them is unset
 */
export const operatorIdentityIfSet = (): Operator | undefined => {
    const config = siteConfig();
    return REQUIRED.every((name) => config[name] !== undefined) ? operatorIdentity() : undefined;
};

/**
 * A module's boot check that it cannot run without the operator (a seller owes it to consumers).
 * @param owner - the module that needs it, named in the refusal ("is required with the shop")
 * @returns a slice `check`: one problem per unset required variable
 */
export const requireOperator =
    (owner: string) =>
    (_config: unknown, environment: Environment): string[] => {
        // `undefined`: the site slice itself is misfit, and it reports that on its own.
        const operator = siteConfig.readIn(environment);
        if (!operator) return [];
        return REQUIRED.filter((name) => operator[name] === undefined).map(
            (name) => `${name} is required with ${owner}`
        );
    };
