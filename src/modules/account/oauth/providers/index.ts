/**
 * @module
 * The OAuth provider registry — unlike a module's single active provider,
 * MULTIPLE providers may be enabled at once, so this exposes "which are configured right now"
 * rather than memoising one winner. Each entry is a closure re-checked on every call, not a value
 * computed at import time: a provider becomes configured the moment its env vars are set, with no
 * restart-shaped memoisation to go stale.
 */

import { createProviderRegistry } from '@infrastructure/runtime/provider-registry';
import { googleOAuthProvider } from './google';
import { isOAuthProviderConfigured } from '../config';
import { githubOAuthProvider } from './github';
import type { OAuthProvider } from './port';

/** A registered entry is a FACTORY, not a value: "configured" can change between calls. */
type OAuthProviderFactory = () => OAuthProvider | undefined;

/**
 * Every implementation this PRODUCTION build knows, keyed by the name a route/`OAuthAccount`
 * uses. A live deployment adds one file and calls {@link registerOAuthProvider} — no edit here
 * required. `fake` is NOT seeded here: it is a test double outside `src/`, which the development
 * doubles (`scenarios/support/development-doubles.ts`) register.
 */
const registry = createProviderRegistry<OAuthProviderFactory>({
    google: () => (isOAuthProviderConfigured('google') ? googleOAuthProvider : undefined),
    github: () => (isOAuthProviderConfigured('github') ? githubOAuthProvider : undefined)
});

/** Add (or, in a test, override) one implementation without editing this file. */
export const registerOAuthProvider = (name: string, factory: OAuthProviderFactory): void =>
    registry.register(name, factory);

/** The names `oauthProviders` on `GET /config` reports — a deployment with no keys set lists none. */
export const enabledProviders = (): string[] =>
    registry.names().filter((name) => registry.resolve(name)?.() !== undefined);

/**
 * Resolve one provider by name, only if it is actually enabled — an unset `NODE_OAUTH_GOOGLE_*`
 * pair makes `google` behave as if the route did not exist, same as an unset
 * `NODE_ANTIBOT_PROVIDER` does for antibot: loud (404 from the controller), never silently wrong.
 */
export const resolveOAuthProvider = (name: string): OAuthProvider | undefined => {
    const factory = registry.resolve(name);
    // `typeof`, not `?.()`: the visitor types the name, and this is the check CodeQL recognises.
    return typeof factory === 'function' ? factory() : undefined;
};
