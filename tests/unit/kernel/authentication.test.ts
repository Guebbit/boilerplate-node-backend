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
    cookieAuthenticatesRequests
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

    it('is refused for the machine-credential resolver too', async () => {
        const kernel = await freshKernel();
        kernel.registerCredentialResolver({
            fromBearerToken: () => Promise.resolve({ miss: 'malformed' })
        });
        expect(() => {
            kernel.registerCredentialResolver({
                fromBearerToken: () => Promise.resolve({ miss: 'malformed' })
            });
        }).toThrow('two sign-in modules installed');
    });
});
