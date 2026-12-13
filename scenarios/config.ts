/**
 * @module
 * The seed accounts' passwords, as one config slice: `NODE_SEED_ADMIN_PASSWORD` and
 * `NODE_SEED_USER_PASSWORD`, each with its committed, public fallback.
 *
 * Not part of the app's boot gate — only a script reads them (the API client collection) — but read
 * through the same layer, so a blank value means "unset" here as everywhere.
 */

import { defineConfig } from '@infrastructure/config/define';
import { text } from '@infrastructure/config/fields';
import { personas } from './personas-schema';

/** The committed password of every account, from `shared/scenarios/personas.generated.yaml`. */
const { accounts } = personas;

/**
 * One seed credential's field. The fallback is a real demo value, not a placeholder: it is public
 * on purpose and only the generated client collection ever sends it.
 *
 * @param fallback - the committed value used when the variable is unset
 */
const seedPassword = (fallback: string) => text({ default: fallback, sensitive: true });

/** The seed accounts' passwords. */
export const seedPasswordsConfig = defineConfig({
    name: 'scenario-seeds',
    shape: {
        NODE_SEED_ADMIN_PASSWORD: seedPassword(accounts.admin.defaultPassword),
        NODE_SEED_USER_PASSWORD: seedPassword(accounts.user.defaultPassword)
    }
});

/**
 * The admin's and the user's password: the env override, else the committed default.
 * @returns the password of each account, by the name a collection asks for
 */
export const seedPasswords = (): Record<'admin' | 'user', string> => {
    const config = seedPasswordsConfig();
    return { admin: config.NODE_SEED_ADMIN_PASSWORD, user: config.NODE_SEED_USER_PASSWORD };
};
