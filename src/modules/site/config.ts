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
 * The operator's legal identity, all optional here: a site runs without it, and the frontend's
 * pages say the legal text is missing. A module that legally needs it requires it in its own
 * config check (`requireOperator`).
 */
export const siteConfig = defineConfig({
    name: 'site',
    shape: {
        NODE_LEGAL_NAME: text(),
        NODE_LEGAL_VAT_NUMBER: text(),
        NODE_LEGAL_TRADE_REGISTER: text(),
        NODE_LEGAL_REGISTRATION_NUMBER: text(),
        NODE_LEGAL_STREET: text(),
        NODE_LEGAL_CITY: text(),
        NODE_LEGAL_ZIP: text(),
        NODE_LEGAL_COUNTRY: country(),
        // Optional for the site; a module that sells to consumers may require it (CRD Art. 6(1)(c)).
        NODE_LEGAL_PHONE: text(),
        // The legal-notice address; unset means the support address (`NODE_SUPPORT_EMAIL`).
        NODE_LEGAL_EMAIL: email()
    }
});
