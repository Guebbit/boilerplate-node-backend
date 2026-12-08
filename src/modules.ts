/**
 * @module
 * THE registry: which domains this build serves. The list itself is generated, so nothing here
 * names a module: adding one is a folder under `src/modules/` plus `npm run regenerate`, and
 * removing one is `rm -rf` plus the same (`docs/build/module-lifecycle.md`). Any resulting break
 * is real coupling worth seeing.
 *
 * The contract bundlers do not read the list: they run before `enabledModules` is even importable
 * (its modules import the generated `@api/` client the bundler produces), so they discover
 * modules from disk instead (`scripts/contracts/section-order.ts`). The generator does the same
 * (`scripts/docs/module-registry.ts`).
 *
 * @see docs/build/module-registry.md#the-one-registry-and-everything-that-reads-from-the-folder
 */

import { enabledModules } from './modules.generated';

export { enabledModules, type ModuleName } from './modules.generated';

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
