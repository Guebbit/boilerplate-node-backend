/**
 * @module
 * THE registry: which domains this build serves. Adding one is a folder under `src/modules/` plus
 * three edits here (the import, the {@link enabledModules} entry and the {@link ModuleName}
 * member), plus the conditional lists in `scripts/scaffold/central-edits.ts`; removing one is `rm -rf` plus deleting those, and any resulting break is real
 * coupling worth seeing (`docs/build/module-lifecycle.md`). Order is alphabetical only to keep
 * diffs boring — import resolution and `subscribe` timing don't depend on it. Mount order does in
 * exactly one place: `inventory` before `products`, which alphabetical order gives, so `GET
 * /products/availability` is not read as `GET /products/{id}`
 * (`src/modules/inventory/availability-routes.ts`). The
 * contract bundlers do not read this list: they run before `enabledModules` is even importable
 * (its modules import the generated `@api/` client the bundler produces), so they discover
 * modules from disk instead
 * (`scripts/contracts/section-order.ts`).
 */

import type { AppModule } from '@kernel/registry';
import access from './modules/access/module';
import account from './modules/account/module';
import addresses from './modules/addresses/module';
import analytics from './modules/analytics/module';
import antibot from './modules/antibot/module';
import apiKeys from './modules/api-keys/module';
import auditLogs from './modules/audit-logs/module';
import browser from './modules/browser/module';
import cart from './modules/cart/module';
import delivery from './modules/delivery/module';
import inventory from './modules/inventory/module';
import invoicing from './modules/invoicing/module';
import locales from './modules/locales/module';
import notes from './modules/notes/module';
import notifications from './modules/notifications/module';
import observability from './modules/observability/module';
import orders from './modules/orders/module';
import payments from './modules/payments/module';
import products from './modules/products/module';
import returns from './modules/returns/module';
import shop from './modules/shop/module';
import shopTasks from './modules/shop-tasks/module';
import site from './modules/site/module';
import sitemap from './modules/sitemap/module';
import stats from './modules/stats/module';
import stockAlerts from './modules/stock-alerts/module';
import tasks from './modules/tasks/module';
import users from './modules/users/module';
import webhooks from './modules/webhooks/module';
import wishlist from './modules/wishlist/module';
import zammad from './modules/zammad/module';

/** Every module this build serves, in the one list the app tier, docs and scripts all walk. */
export const enabledModules: AppModule[] = [
    access,
    account,
    addresses,
    analytics,
    antibot,
    apiKeys,
    auditLogs,
    browser,
    cart,
    delivery,
    inventory,
    invoicing,
    locales,
    notes,
    notifications,
    observability,
    orders,
    payments,
    products,
    returns,
    shop,
    shopTasks,
    site,
    sitemap,
    stats,
    stockAlerts,
    tasks,
    users,
    webhooks,
    wishlist,
    zammad
];

/**
 * The names of the modules this build mounts: what decides whether a contract path is a path this
 * server can answer (the 405 guard, the `OPTIONS` answer). Built once so both read the same set.
 */
export const servedModuleNames: ReadonlySet<string> = new Set(
    enabledModules.map(({ name }) => name)
);

/**
 * Every enabled module's own directory of one kind, in registry order. A module carries its own
 * copy or none; this is the one place that turns the registry into the flat list the consumer
 * takes — `bootI18n` for `locales`, `registerTemplateDirectories` (`mailer.ts`) for `templates`.
 *
 * @param kind - which manifest field to collect
 * @returns the directories to register, one per module that ships one
 */
export const enabledModuleDirectories = (kind: 'locales' | 'templates'): string[] =>
    enabledModules
        .map((appModule) => appModule[kind])
        .filter((directory) => directory !== undefined);

/**
 * Every name a module in this build can carry — what a module table may key itself on instead of
 * `string`, so naming one this build does not mount is a compile error rather than a test that has
 * to run first (`scenarios/index.ts`'s `moduleFixtures`).
 *
 * Hand-listed rather than read off {@link enabledModules}: `AppModule.name` is `string`, and a
 * plain object literal widens a literal property to its declared field type regardless — there is
 * no `typeof` expression that would claw the literal back. One more line here is the cost of
 * adding a module already; this one carries an alphabetical order to keep it boring, same as the
 * array above.
 */
export type ModuleName =
    | 'access'
    | 'account'
    | 'addresses'
    | 'analytics'
    | 'antibot'
    | 'api-keys'
    | 'audit-logs'
    | 'browser'
    | 'cart'
    | 'delivery'
    | 'inventory'
    | 'invoicing'
    | 'locales'
    | 'notes'
    | 'notifications'
    | 'observability'
    | 'orders'
    | 'payments'
    | 'products'
    | 'returns'
    | 'shop'
    | 'shop-tasks'
    | 'site'
    | 'sitemap'
    | 'stats'
    | 'stock-alerts'
    | 'tasks'
    | 'users'
    | 'webhooks'
    | 'wishlist'
    | 'zammad';
