/**
 * @module
 * `admin-key`: the empty tier's only sign-in. With `NODE_ADMIN_KEY` set, a bearer token equal to it
 * is the admin. Unset, the module does nothing. A fork that adds a real sign-in module (`account`)
 * removes this one, or the kernel refuses to start with two.
 *
 * @see docs/modules/admin-key.md#what-it-does
 */

import type { AppModule } from '@kernel/registry';
import { registerAuthResolver } from '@kernel/authentication';
import { adminKeyConfig } from './config';
import { adminKeyResolver } from './resolver';
import { router } from './routes';

/** This module's manifest entry. */
export default {
    name: 'admin-key',
    mounts: [{ basePath: '/admin-key', routes: router }],
    config: [adminKeyConfig.slice],
    // The key is one shared secret, not a person: nothing here belongs to anyone's export.
    personalData: 'none',
    onRegistered: () => {
        if (adminKeyConfig().NODE_ADMIN_KEY) registerAuthResolver(adminKeyResolver);
    }
} satisfies AppModule;
