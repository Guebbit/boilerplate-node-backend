/**
 * @module
 * The `shop` scenario: the `furnished` starting rows (the access model and every `moduleFixtures`
 * fixture), then the order book `flows/shop-history.ts` lives through. Discovered by `npm run regenerate`
 * (`scenarios/scenarios.generated.ts`), so the strip deletes this file rather than editing the
 * registry that lists it.
 *
 * @see docs/build/demo-profile.md#how-a-scenario-is-built
 */

import { scenario as furnished } from './furnished.scenario';
import { SEED_PRODUCT_IDS } from './product-ids';
import { driveShopHistory } from './flows/shop-history';

/**
 * The `shop` scenario's PINNED subjects: one row id per guarantee a module declares in its own
 * `module.ts` (`AppModule.scenario`).
 *
 * The answer to the manifest's question. `tests/integration/scenarios/shop.test.ts` holds the two
 * equal in both directions, so a guarantee declared and never pinned fails the suite, and so does
 * a subject left behind after the module that wanted it was deleted.
 *
 * Only `products` pins a row here: every other guarantee names a row the flows produce, and
 * those ids exist only once a process has actually run them.
 */
const SHOP_SUBJECTS: Readonly<Record<string, string>> = {
    'product.softDeleted': SEED_PRODUCT_IDS.heaterSoftDeleted,
    'product.inactive': SEED_PRODUCT_IDS.bundleInactive,
    'product.offSale': SEED_PRODUCT_IDS.bedOffSale,
    'product.outOfStock': SEED_PRODUCT_IDS.scratchPostOutOfStock,
    'product.barebones': SEED_PRODUCT_IDS.barebones,
    'product.inStock': SEED_PRODUCT_IDS.dogBedPremium,
    'product.rich': SEED_PRODUCT_IDS.dogFoodStandard,
    'product.digital': SEED_PRODUCT_IDS.puppyCourseDigital,
    'product.lowStock': SEED_PRODUCT_IDS.bowlLowStock,
    'product.noWithdrawal': SEED_PRODUCT_IDS.bowlNoWithdrawal,
    'product.heavy': SEED_PRODUCT_IDS.catTreeHeavy
};

/** The scenario `scenarios/index.ts` registers under the name `shop`. */
export const scenario = {
    seed: furnished.seed,
    drive: driveShopHistory,
    subjects: SHOP_SUBJECTS
};
