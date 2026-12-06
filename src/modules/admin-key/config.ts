/**
 * @module
 * In any module: the environment variables this module reads, declared once, typed and checked at
 * boot. Here: the one shared admin key.
 *
 * @see docs/modules/admin-key.md#what-it-does
 */

import { defineConfig } from '@infrastructure/config/define';
import { secret } from '@infrastructure/config/fields';

/**
 * `minLength: 0` on purpose: UNSET is a supported state (nobody can sign in, every guarded route
 * answers 401), so boot only refuses a key that is SET and too short. Generate one with
 * `openssl rand -hex 32`.
 */
export const adminKeyConfig = defineConfig({
    name: 'admin-key',
    shape: {
        NODE_ADMIN_KEY: secret({
            minLength: 0,
            minBytes: 32,
            placeholder: 'change-me-dev-admin-key'
        })
    }
});
