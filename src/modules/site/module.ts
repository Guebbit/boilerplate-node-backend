/**
 * @module
 * Who runs the site: the provider identity a visitor is entitled to, published as `operator` on
 * `GET /config` once the deployment sets the five required variables. No routes and no
 * persistence: the identity is the deployment's own `NODE_LEGAL_*` configuration, and this module
 * refuses nothing at boot.
 *
 * @see docs/modules/site.md#operator-identity
 */

import type { AppModule } from '@kernel/registry';
import { siteConfig } from './config';
import { operatorIdentityIfSet } from './services/operator-identity';

/** This module's manifest entry: the config slice and the `operator` of `GET /config`. */
export default {
    name: 'site',
    config: [siteConfig.slice],
    /** The operator identity of `GET /config`; no `operator` member until all five are set. */
    publicConfig: () => {
        const operator = operatorIdentityIfSet();
        return Promise.resolve(operator ? { operator } : {});
    },
    /** No collection: the identity is configuration, not stored data. */
    personalData: 'none'
} satisfies AppModule;
