/**
 * `resolveBearer`/`resolveCookie`/`watchCookie` — `src/kernel/authentication.ts`, the one branch
 * `tests/unit/kernel/authorizations.test.ts` cannot reach: that file registers a resolver at
 * module load, so this is a separate file specifically to keep `resolver` unset — Jest gives each
 * test file its own module registry, so importing `@kernel/authentication` here without calling
 * `registerAuthResolver` first is what exercises the "no `account` module in this build" branch.
 */

import type { AuthResolver } from '@kernel/authentication';
import {
    resolveBearer,
    resolveCookie,
    watchCookie,
    cookieAuthenticatesRequests,
    bearerCredentialKindOf
} from '@kernel/authentication';

describe('resolveBearer / resolveCookie / watchCookie with no resolver registered', () => {
    it('answers a malformed miss — a guest, never an error and never an outage', async () => {
        await expect(resolveBearer('any.token.here')).resolves.toEqual({ miss: 'malformed' });
        await expect(resolveCookie('any.token.here')).resolves.toEqual({ miss: 'malformed' });
        await expect(watchCookie('any.token.here')).resolves.toEqual({ miss: 'malformed' });
    });

    it('says the cookie authenticates nothing, rather than throwing', () => {
        /**
         * A build with no `account` has no sessions at all; `getAuth` asks this on every cookie-
         * carrying request, so it must be a plain answer.
         */
        expect(cookieAuthenticatesRequests()).toBe(false);
    });
});

/**
 * A fresh copy of the kernel module, so each case starts with no resolver installed whatever the
 * cases above registered.
 */
const freshKernel = async (): Promise<typeof import('@kernel/authentication')> => {
    let kernel: typeof import('@kernel/authentication') | undefined;
    await jest.isolateModulesAsync(async () => {
        kernel = await import('@kernel/authentication');
    });
    if (!kernel) throw new Error('the isolated kernel did not load');
    return kernel;
};

/** A resolver that answers nobody; only its identity matters to the registration rule. */
const makeResolver = (): AuthResolver => ({
    fromBearer: () => Promise.resolve({ miss: 'malformed' }),
    fromCookie: () => Promise.resolve({ miss: 'malformed' }),
    watchCookie: () => Promise.resolve({ miss: 'malformed' }),
    cookieAuthenticates: () => false,
    clearDeadCookie: () => undefined
});

describe('a second sign-in module', () => {
    it('is refused, rather than silently replacing the first', async () => {
        const kernel = await freshKernel();
        kernel.registerAuthResolver(makeResolver());
        expect(() => {
            kernel.registerAuthResolver(makeResolver());
        }).toThrow('two sign-in modules installed');
    });

    it('is a no-op when it is the same resolver registered again', async () => {
        const kernel = await freshKernel();
        const resolver = makeResolver();
        kernel.registerAuthResolver(resolver);
        expect(() => {
            kernel.registerAuthResolver(resolver);
        }).not.toThrow();
    });

    it('is refused for the machine-credential resolver of the same kind too', async () => {
        const kernel = await freshKernel();
        kernel.registerCredentialResolver('api_key', {
            fromBearerToken: () => Promise.resolve({ miss: 'malformed' })
        });
        expect(() => {
            kernel.registerCredentialResolver('api_key', {
                fromBearerToken: () => Promise.resolve({ miss: 'malformed' })
            });
        }).toThrow('two sign-in modules installed');
    });
});

describe('credential resolvers of different kinds', () => {
    it('sit side by side, and a token reaches the resolver its prefix names', async () => {
        const kernel = await freshKernel();
        const seen: string[] = [];
        kernel.registerCredentialResolver('api_key', {
            fromBearerToken: (token) => {
                seen.push(`api_key:${token}`);
                return Promise.resolve({ miss: 'revoked' });
            }
        });
        kernel.registerCredentialResolver('personal_token', {
            fromBearerToken: (token) => {
                seen.push(`personal_token:${token}`);
                return Promise.resolve({ miss: 'expired' });
            }
        });

        await expect(kernel.resolveCredential('api_key', 'sk_a')).resolves.toEqual({
            miss: 'revoked'
        });
        await expect(kernel.resolveCredential('personal_token', 'pat_b')).resolves.toEqual({
            miss: 'expired'
        });
        expect(seen).toEqual(['api_key:sk_a', 'personal_token:pat_b']);
    });

    it('answer a malformed miss for a kind nobody registered', async () => {
        const kernel = await freshKernel();
        kernel.registerCredentialResolver('api_key', {
            fromBearerToken: () => Promise.resolve({ miss: 'revoked' })
        });

        await expect(kernel.resolveCredential('personal_token', 'pat_b')).resolves.toEqual({
            miss: 'malformed'
        });
    });
});

describe('the bearer prefix table', () => {
    it.each([
        ['sk_a1b2c3d4_secret', 'api_key'],
        ['pat_a1b2c3d4_secret', 'personal_token'],
        ['ses_abcdef', undefined],
        ['eyJhbGciOi', undefined]
    ])('reads %s as %s', (token, kind) => {
        expect(bearerCredentialKindOf(token)).toBe(kind);
    });
});
