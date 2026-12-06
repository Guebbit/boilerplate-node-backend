/**
 * @module
 * The kernel's `AuthResolver`, answered by one shared key instead of accounts: a bearer token that
 * equals `NODE_ADMIN_KEY` is the deployment's admin. Nothing else authenticates: no cookie, no
 * refresh, no sign-out.
 *
 * @see docs/modules/admin-key.md#what-it-does
 */

import type { AuthResolver } from '@kernel/authentication';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { constantTimeEqual } from '@infrastructure/security/constant-time';
import type { AuthContext } from '@types';
import { adminKeyConfig } from './config';

/**
 * The one identity the key stands for, a fixed ObjectId so rows it writes (a note's owner) keep the
 * same owner across restarts.
 */
export const ADMIN_KEY_USER_ID = '000000000000000000000001';

/**
 * Who the key resolves to. `authenticatorArmed` is true because there is no second factor to arm
 * for a shared key, and a staff role is withheld without it (`staffRoleWithheld`).
 */
const adminContext = (): AuthContext => ({
    id: ADMIN_KEY_USER_ID,
    email: 'admin-key@invalid',
    username: 'admin',
    roles: { tenant: 'admin', platform: null },
    tenantId: DEPLOYMENT_TENANT_ID,
    authTime: Math.floor(Date.now() / 1000),
    amr: ['pwd'],
    twoFactorArmed: false,
    authenticatorArmed: true,
    verified: true
});

/**
 * One object for the module's lifetime: registering it again is a no-op, a new object each time
 * would trip the kernel's two-sign-in-modules throw.
 */
export const adminKeyResolver: AuthResolver = {
    fromBearer: (token) => {
        const key = adminKeyConfig().NODE_ADMIN_KEY;
        // An unset key authenticates nothing; `constantTimeEqual` so a wrong guess leaks no prefix.
        return Promise.resolve(
            key && constantTimeEqual(key, token)
                ? { ok: adminContext() }
                : { miss: 'invalid_signature' as const }
        );
    },
    // The key travels in the Authorization header only: a cookie never carries it.
    fromCookie: () => Promise.resolve({ miss: 'malformed' as const }),
    watchCookie: () => Promise.resolve({ miss: 'malformed' as const }),
    cookieAuthenticates: () => false,
    clearDeadCookie: () => undefined
};
