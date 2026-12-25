/**
 * @module
 * Every env var `npm run setup` can fill, read off the boot gate's own rules rather than listed
 * twice: a new module's secret is covered automatically when its rule has `minBytes`, the same
 * reason `assertModuleConfig` folds module-declared and app-level slices together
 * (`kernel/module-config.ts`).
 */

import { allConfigSlices } from '../../src/app/config';
import { enabledModules } from '../../src/modules';

/** One variable `npm run setup` may fill, and the exact placeholder it replaces. */
export interface FillableKey {
    /** The environment variable's name. */
    key: string;
    /** The exact text in `.env` that marks it as unset. */
    placeholder: string;
}

/**
 * Every field across the app tier and the enabled modules whose presence rule names a
 * `placeholder` for a key the operator generates (`minBytes`). A field with none (`NODE_URL`,
 * `NODE_CORS_ORIGIN`) names no wrong value to replace, and RabbitMQ's `guest` login is refused in
 * a deployment but right on a developer's machine: both stay the operator's own call.
 */
export const fillableKeys = (): FillableKey[] => {
    const seen = new Map<string, string>();
    for (const slice of allConfigSlices(enabledModules))
        for (const { name, presence } of slice.fields)
            if (presence?.placeholder && presence.minBytes !== undefined)
                seen.set(name, presence.placeholder);

    return [...seen].map(([key, placeholder]) => ({ key, placeholder }));
};
