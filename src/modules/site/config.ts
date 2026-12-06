/**
 * @module
 * The operator's legal identity, as the `NODE_LEGAL_*` variables. Read per call by
 * `services/operator-identity.ts`, so a test can vary any of them. A deployment corrects one with
 * a restart.
 *
 * @see docs/modules/site.md#operator-identity
 */

import { defineConfig } from '@infrastructure/config/define';
import { country, email, text } from '@infrastructure/config/fields';

/**
 * The operator's legal identity: name and postal address are required (e-Commerce
 * Directive Art. 5(1)(a)-(c), GDPR Art. 13(1)(a)); the rest is published when set.
 */
export const siteConfig = defineConfig({
    name: 'site',
    shape: {
        NODE_LEGAL_NAME: text({ required: { minLength: 1 } }),
        NODE_LEGAL_VAT_NUMBER: text(),
        NODE_LEGAL_TRADE_REGISTER: text(),
        NODE_LEGAL_REGISTRATION_NUMBER: text(),
        NODE_LEGAL_STREET: text({ required: { minLength: 1 } }),
        NODE_LEGAL_CITY: text({ required: { minLength: 1 } }),
        NODE_LEGAL_ZIP: text({ required: { minLength: 1 } }),
        NODE_LEGAL_COUNTRY: country({ required: { minLength: 1 } }),
        // Optional for the site; a module that sells to consumers may require it (CRD Art. 6(1)(c)).
        NODE_LEGAL_PHONE: text(),
        // The legal-notice address; unset means the support address (`NODE_SUPPORT_EMAIL`).
        NODE_LEGAL_EMAIL: email()
    }
});
