/**
 * @module
 * The shop's demo accounts: ids a module owns, so a build without the shop has none of them.
 * `shared/scenarios/personas.yaml` gets the account itself from `src/modules/shop/personas.yaml`.
 *
 * @see docs/build/demo-profile.md#the-named-accounts
 */

/** The ids of the accounts the shop declares, by persona name; `scenarios/accounts.ts` adds them to `SEED_IDS`. */
export const personaIds = {
    warehouse: '65df1a2b3c4d5e6f7a8b9c21'
};
