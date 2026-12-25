/**
 * @module
 * The secrets `npm run demo` needs and no stored row depends on.
 *
 * @see docs/build/demo-profile.md#signing-in-to-the-demo
 */

import { randomBytes } from 'node:crypto';

/**
 * `.env`'s own value, else a new random 32-byte key on every start, so no working credential sits
 * in the repository. `||`: `.env-example` ships an empty `NODE_ADMIN_KEY=`, and empty is no key.
 *
 * @param fromDotenv - what `.env` holds for the variable
 */
export const demoSecret = (fromDotenv: string | undefined): string =>
    fromDotenv || randomBytes(32).toString('hex');
