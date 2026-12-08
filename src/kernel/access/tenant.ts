/**
 * @module
 * The one site's pinned `_id`, the sole home every caller imports it from. Its own file so
 * `permissions.ts` (`anonymousCaller`, `SYSTEM_ACTOR`) and the modules that also need it import it
 * without a cycle.
 */

/**
 * The one site's pinned `_id` — same format and vintage as `@scenarios/accounts`'s ids.
 *
 * Named for the DEPLOYMENT, not the demo: production code addresses the site through this
 * (`permissions.ts`), so a `DEMO_` prefix would describe the one scenario that is guaranteed
 * absent there.
 *
 * Every deployment reads this constant directly rather than looking its site up: with one site per
 * database, the id can be fixed at build time instead of resolved at boot, the Django `SITE_ID`
 * pattern. A module that stores the site row sets it on INSERT only, so it survives every
 * reseed unchanged: `emptyDatabase()` (never `dropDatabase()`) leaves the row itself in place, and
 * even a from-empty reseed recreates the same id rather than minting a fresh one.
 */
export const DEPLOYMENT_TENANT_ID = '65dd20000000000000000001';
