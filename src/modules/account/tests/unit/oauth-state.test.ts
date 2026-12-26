/**
 * @module
 * The OAuth CSRF and PKCE handshakes, plus the `continue` path guard — `oauth/state.ts`. Pure
 * functions only: cookie plumbing is exercised end to end by the integration/contract suites,
 * this covers the comparisons and both token shapes.
 */

import {
    generateOAuthState,
    stateMatches,
    generateCodeVerifier,
    codeChallengeOf,
    isSameOriginPath,
    isLocaleTag
} from '../../oauth/state';

describe('generateOAuthState', () => {
    it("mints 128 bits of entropy behind the provider's name", () => {
        expect(generateOAuthState('google')).toMatch(/^google\.[\da-f]{32}$/);
    });

    it('never repeats across calls', () => {
        expect(generateOAuthState('google')).not.toBe(generateOAuthState('google'));
    });
});

describe('stateMatches', () => {
    it('matches an identical, non-empty pair', () => {
        expect(stateMatches('google', 'google.abc', 'google.abc')).toBe(true);
    });

    it('rejects a mismatch', () => {
        expect(stateMatches('google', 'google.abc', 'google.different')).toBe(false);
    });

    it.each(['github.abc', 'google-two.abc', 'abc'])(
        'rejects a matching pair (%s) that was not made for the provider answering',
        (state) => {
            expect(stateMatches('google', state, state)).toBe(false);
        }
    );

    it('rejects when either side is missing', () => {
        expect(stateMatches('google', undefined, 'google.abc')).toBe(false);
        expect(stateMatches('google', 'google.abc', undefined)).toBe(false);
        expect(stateMatches('google', undefined, undefined)).toBe(false);
    });

    it('rejects a repeated query param — express hands that back as an array', () => {
        expect(stateMatches('google', 'google.abc', ['google.abc'])).toBe(false);
    });

    it('rejects two empty cookies rather than treating them as matching', () => {
        expect(stateMatches('google', '', '')).toBe(false);
    });
});

describe('generateCodeVerifier', () => {
    it('mints a base64url string with 256 bits of entropy', () => {
        const verifier = generateCodeVerifier();

        expect(verifier).toMatch(/^[\w-]{43}$/);
    });

    it('never repeats across calls', () => {
        expect(generateCodeVerifier()).not.toBe(generateCodeVerifier());
    });
});

describe('codeChallengeOf', () => {
    it('is deterministic — the same verifier always hashes to the same challenge', () => {
        const verifier = generateCodeVerifier();

        expect(codeChallengeOf(verifier)).toBe(codeChallengeOf(verifier));
        expect(codeChallengeOf(verifier)).toMatch(/^[\w-]{43}$/);
    });

    it('differs for a different verifier', () => {
        expect(codeChallengeOf('verifier-a')).not.toBe(codeChallengeOf('verifier-b'));
    });

    it("matches RFC 7636's own worked example", () => {
        // https://www.rfc-editor.org/rfc/rfc7636#appendix-B
        expect(codeChallengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
            'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
        );
    });
});

describe('isSameOriginPath', () => {
    it('accepts a single leading slash', () => {
        expect(isSameOriginPath('/checkout')).toBe(true);
    });

    it.each([
        '/en/notes?page=2#top',
        '/products?category=x#top',
        "/products?q=o'neil",
        '/products#top'
    ])('keeps the query and hash of %s', (value) => {
        expect(isSameOriginPath(value)).toBe(true);
    });

    it.each([
        '/..//evil.example',
        '/%2e%2e//evil.example',
        '/a/../..//evil.example',
        String.raw`/.\/evil.example`,
        '/\n/evil.example',
        '/a/../b'
    ])('rejects the path %j, which resolves to another one', (value) => {
        expect(isSameOriginPath(value)).toBe(false);
    });

    it('rejects a protocol-relative address — a browser follows it off-site', () => {
        expect(isSameOriginPath('//evil.example/phish')).toBe(false);
    });

    it('rejects a backslash that a browser reads as a second slash', () => {
        expect(isSameOriginPath(String.raw`/\evil.example`)).toBe(false);
        expect(isSameOriginPath('/\t/evil.example')).toBe(false);
    });

    it('rejects an absolute URL', () => {
        expect(isSameOriginPath('https://evil.example/phish')).toBe(false);
    });

    it('rejects a path with no leading slash', () => {
        expect(isSameOriginPath('checkout')).toBe(false);
    });

    it('rejects anything that is not a single string', () => {
        expect(isSameOriginPath(undefined)).toBe(false);
        // A repeated query param — express hands that back as an array, same trap `stateMatches` guards.
        expect(isSameOriginPath(['/a', '/b'])).toBe(false);
        expect(isSameOriginPath(42)).toBe(false);
    });
});

describe('isLocaleTag', () => {
    it.each(['it', 'en', 'pt-BR', 'zh-Hant-TW', 'fil'])('accepts %s', (tag) => {
        expect(isLocaleTag(tag)).toBe(true);
    });

    it.each([
        ['empty', ''],
        ['one letter', 'e'],
        ['a URL', 'https://evil.example'],
        ['a path', '/it'],
        ['markup', 'it"><script>'],
        ['a CRLF injection', 'it\r\nSet-Cookie: x=1'],
        ['an underscore form', 'pt_BR'],
        ['too many subtags', 'aa-bbbb-cccc-dddd-eeee'],
        ['an array', ['it']],
        ['undefined', undefined]
    ])('rejects %s', (_label, value) => {
        expect(isLocaleTag(value)).toBe(false);
    });
});
