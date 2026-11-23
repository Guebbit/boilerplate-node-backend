/**
 * @module
 * Who runs the site: the provider identity a visitor is entitled to, published as `operator` on
 * `GET /config`. No routes and no persistence: the identity is the deployment's own
 * `NODE_LEGAL_*` configuration, and this module's config slice is its boot gate.
 *
 * @see docs/modules/site.md#operator-identity
 */

import type { AppModule } from '@kernel/registry';
import { siteConfig } from './config';
import { operatorIdentity } from './services/operator-identity';

/** This module's manifest entry: the config gate and the `operator` of `GET /config`. */
export default {
    name: 'site',
    config: [siteConfig.slice],
    /** The operator identity of `GET /config`. Rejects when a required `NODE_LEGAL_*` is unset. */
    publicConfig: () => Promise.resolve({ operator: operatorIdentity() }),
    /** No collection: the identity is configuration, not stored data. */
    personalData: 'none'
} satisfies AppModule;
