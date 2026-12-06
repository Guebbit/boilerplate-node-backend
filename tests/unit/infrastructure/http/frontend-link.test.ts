/**
 * `src/infrastructure/http/frontend-link.ts` — one job: a template plus parameters becomes a link
 * into the paired frontend. `account` and `orders` own which KINDS exist, their own env vars and
 * default templates — this only covers what infrastructure itself is responsible for: the
 * origin, the locale segment, and placeholder substitution.
 */

import { frontendLink, linkTemplate, ownLinkRows } from '@infrastructure/http/frontend-link';
import { resetSupportedLocales } from '@infrastructure/i18n';
import { setEnvironment } from '@tests/environment';

/** A fixed token the link is built from. */
const TOKEN = 'a1b2c3d4e5f6';

/** Overrides the environment for this case and drops the locale-list cache they may affect. */
const useEnvironment = (overrides: Record<string, string | undefined>): void => {
    setEnvironment(overrides);
    resetSupportedLocales();
};

// The overrides go by themselves after a case; the cache they primed does not.
afterEach(resetSupportedLocales);

describe('frontendLink — placeholder substitution', () => {
    it('fills a named placeholder and URL-encodes the value', () => {
        expect(frontendLink('verify-email/confirm#token={token}', 'en', { token: TOKEN })).toBe(
            `http://localhost:8080/en/verify-email/confirm#token=${TOKEN}`
        );
    });

    it('fills more than one placeholder in the same template', () => {
        expect(frontendLink('orders/{id}/track/{code}', 'en', { id: 'order-1', code: 'abc' })).toBe(
            'http://localhost:8080/en/orders/order-1/track/abc'
        );
    });

    it('leaves a template with no placeholders untouched', () => {
        expect(frontendLink('orders/order-1', 'en')).toBe(
            'http://localhost:8080/en/orders/order-1'
        );
    });

    it('URL-encodes a value that would otherwise change the path shape', () => {
        expect(frontendLink('orders/{id}', 'en', { id: 'order 1/2' })).toBe(
            'http://localhost:8080/en/orders/order%201%2F2'
        );
    });

    it('ignores a param name the template never uses', () => {
        expect(frontendLink('orders/{id}', 'en', { id: 'order-1', unused: 'x' })).toBe(
            'http://localhost:8080/en/orders/order-1'
        );
    });
});

describe('frontendLink — the locale segment', () => {
    it('puts the locale first, right after the origin', () => {
        const url = frontendLink('verify-email/confirm#token={token}', 'it', { token: TOKEN });

        expect(new URL(url).pathname).toBe(`/it/verify-email/confirm`);
    });

    it('opens a regional tag in its served base language, as the mail is written', () => {
        useEnvironment({ NODE_SUPPORTED_LOCALES: 'en,it' });
        const url = frontendLink('verify-email/confirm#token={token}', 'it-CH', {
            token: TOKEN
        });

        expect(new URL(url).pathname.startsWith('/it/')).toBe(true);
    });

    it('sends an unserved locale to the fallback, not the default, rather than 404ing the link', () => {
        useEnvironment({
            NODE_SUPPORTED_LOCALES: 'en,it',
            NODE_DEFAULT_LOCALE: 'it',
            NODE_FALLBACK_LOCALE: 'en'
        });
        const url = frontendLink('verify-email/confirm#token={token}', 'kl', {
            token: TOKEN
        });

        expect(new URL(url).pathname.startsWith('/en/')).toBe(true);
    });
});

describe('frontendLink — a token in the fragment', () => {
    it('keeps the encoded token out of the path and the query, where a server would see it', () => {
        const url = new URL(
            frontendLink('password-reset/confirm#token={token}', 'en', { token: 'a/b&c=d' })
        );

        expect(url.search).toBe('');
        expect(url.pathname).toBe('/en/password-reset/confirm');
        expect(url.hash).toBe('#token=a%2Fb%26c%3Dd');
    });
});

describe('frontendLink — the origin', () => {
    it("falls back to the frontend's own local dev origin when NODE_FRONTEND_URL is unset", () => {
        useEnvironment({ NODE_FRONTEND_URL: undefined });
        expect(frontendLink('orders/{id}', 'en', { id: 'order-1' })).toBe(
            'http://localhost:8080/en/orders/order-1'
        );
    });

    it('reads NODE_FRONTEND_URL when a deployment sets one', () => {
        useEnvironment({ NODE_FRONTEND_URL: 'https://app.example.com' });
        expect(frontendLink('orders/{id}', 'en', { id: 'order-1' })).toBe(
            'https://app.example.com/en/orders/order-1'
        );
    });
});

describe('ownLinkRows — a module checks the rows it reads', () => {
    it('returns the rows asked for', () => {
        expect(ownLinkRows('links', { verify: linkTemplate }).verify).toBe(
            'verify-email/confirm#token={token}'
        );
        expect(ownLinkRows('links', { notePublished: linkTemplate }).notePublished).toBe(
            'notes/published/{id}'
        );
    });

    it('stops at the first read when a row nobody declares is asked for', () => {
        expect(() => ownLinkRows('staffPages', { nobodyOwnsThis: linkTemplate })).toThrow(
            /nobodyOwnsThis/
        );
    });
});
