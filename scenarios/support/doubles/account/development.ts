/**
 * @module
 * The `account` module's development double: the fake OAuth provider.
 *
 * Its own folder, with `./oauth-fake`, so the module owns its stand-in. `../development.generated.ts`
 * collects `registerDevelopmentDouble` from every folder that declares it, and only
 * `scenarios/support/development-doubles.ts` calls that list — jest's `../register.ts` does not,
 * so a test that wants the fake imports it by hand.
 */

import { registerOAuthProvider } from '@modules/account/oauth/providers';
import { fakeOAuthProvider } from './oauth-fake';

/**
 * Registers the fake provider under the name `fake`. A factory, not a value: the OAuth registry
 * re-asks "is it configured" on every call, and this one always is.
 */
export const registerDevelopmentDouble = (): void => {
    registerOAuthProvider('fake', () => fakeOAuthProvider);
};
