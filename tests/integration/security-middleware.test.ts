/**
 * Two properties of `src/app/security.ts` that nothing else asserts: helmet's headers reach an
 * ordinary API response, and a spoofed `X-Forwarded-For` buys no fresh rate-limit bucket when
 * `NODE_TRUST_PROXY_HOPS` is `0` (the deployment default).
 *
 * The trust-proxy case drives the real app, unlike an identity rate-limit test's address-block
 * cases: those prove a limiter's own budget arithmetic against a trivial harness with
 * `appAnswering`'s `trustProxyHop` set by the test, which is a property of `express-rate-limit`,
 * not of this repo's code. This file's job is proving `src/app/security.ts` itself applied
 * `NODE_TRUST_PROXY_HOPS`, which only the real, fully-wired app can show.
 *
 * @see docs/understand/security.md#trust-proxy-and-the-two-ways-to-get-it-wrong
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Response } from 'supertest';
import { api } from '@tests/api';
import { currentEnvironment } from '@infrastructure/config/store';

/** The global budget's `remaining`, off the draft-12 `RateLimit` header (`"global";a=…;w=…`). */
const remainingOf = (response: Response): number =>
    Number(/"global";a=(\d+)/.exec(response.headers.ratelimit ?? '')?.[1]);

describe('helmet', () => {
    /**
     * One case on a plain API response, not a full-set assertion — that breaks on every helmet
     * upgrade and teaches nothing. `upload-security.test.ts` already covers the STATIC asset path,
     * which `src/app/static-assets.ts` configures deliberately differently (a relaxed
     * `Cross-Origin-Resource-Policy`); this is the gap, the ordinary JSON path.
     */
    it('sets its headers on an ordinary API response', async () => {
        const response = await api().get('/');

        expect(response.headers['x-content-type-options']).toBe('nosniff');
        expect(response.headers).toHaveProperty('x-frame-options');
        expect(response.headers).not.toHaveProperty('x-powered-by');
    });
});

describe('trust proxy', () => {
    /**
     * Drives the REAL app, not a narrower header — the property under test is what
     * `src/app/security.ts` does with `NODE_TRUST_PROXY_HOPS`, and a synthetic app built with
     * Express's own default (`trust proxy` unset) would pass whether or not that code ran at
     * all. `src/app.ts` mounts the global `rateLimiter` ahead of every route; it
     * keys its bucket on `request.ip` with no override, so the `a` of its `"global"` `RateLimit`
     * item is a direct read on what Express resolved `request.ip` to.
     *
     * Two requests, two DIFFERENT forged `X-Forwarded-For` values, from the one real socket
     * address this test process holds: if `X-Forwarded-For` were consulted, each would open its
     * own fresh bucket and `remaining` would not move between them. It drops by exactly one
     * instead — both spent the same bucket, the real socket address, because
     * `NODE_TRUST_PROXY_HOPS=0` (this repo's test and production default) never reads the header.
     */
    it('does not let a forged X-Forwarded-For move the caller to a fresh rate-limit bucket', async () => {
        const first = await api().get('/').set('X-Forwarded-For', '203.0.113.5');
        const second = await api().get('/').set('X-Forwarded-For', '198.51.100.9');

        expect(remainingOf(first)).not.toBeNaN();
        expect(remainingOf(second)).toBe(remainingOf(first) - 1);
    });
});

describe('static files', () => {
    // This file's own sandbox (`tests/support/file-sandbox.ts`) — empty until these land.
    const publicRoot = currentEnvironment().NODE_PUBLIC_PATH!;

    beforeAll(async () => {
        await mkdir(path.join(publicRoot, 'images'), { recursive: true });
        await mkdir(path.join(publicRoot, 'favicon'), { recursive: true });
        await writeFile(path.join(publicRoot, 'images', 'digested.png'), 'png');
        await writeFile(path.join(publicRoot, 'favicon', 'icon.png'), 'png');
        await writeFile(path.join(publicRoot, 'favicon', 'icon.svg'), '<svg/>');
        await writeFile(path.join(publicRoot, 'favicon', 'tile.xml'), '<tile/>');
    });

    afterAll(() => rm(publicRoot, { recursive: true, force: true }));

    it("are not charged against the caller's request budget", async () => {
        const before = await api().get('/');
        await api().get('/favicon/icon.png');
        const after = await api().get('/');

        // One request between the two reads: the second `/`, not the image.
        expect(remainingOf(after)).toBe(remainingOf(before) - 1);
    });

    it('cache an image for a year, since its name never outlives its bytes', async () => {
        const response = await api().get('/images/digested.png');

        expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    });

    it('cache a fixed-name asset for a day, so a new favicon reaches returning visitors', async () => {
        const response = await api().get('/favicon/icon.png');

        expect(response.headers['cache-control']).toBe('public, max-age=86400');
    });

    it.each([
        ['icon.svg', 'image/svg+xml; charset=utf-8'],
        ['tile.xml', 'application/xml; charset=utf-8']
    ])('send %s with its charset', async (file, type) => {
        const response = await api().get(`/favicon/${file}`);

        expect(response.headers['content-type']).toBe(type);
    });

    it('answer a directory with the API 404, never a redirect page', async () => {
        const response = await api().get('/favicon');

        expect(response.status).toBe(404);
        expect(response.headers['content-type']).toContain('application/problem+json');
        expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    });
});

describe('CORS', () => {
    it('lets a browser send Idempotency-Key and read the rate-limit answer', async () => {
        const origin = (currentEnvironment().NODE_CORS_ORIGIN ?? 'http://localhost:8080')
            .split(',', 1)[0]
            .trim();
        const preflight = await api()
            .options('/notes')
            .set('Origin', origin)
            .set('Access-Control-Request-Method', 'POST')
            .set('Access-Control-Request-Headers', 'idempotency-key');
        const response = await api().get('/').set('Origin', origin);

        expect(preflight.headers['access-control-allow-headers']).toMatch(/idempotency-key/i);
        expect(response.headers['access-control-expose-headers']).toMatch(/Retry-After/);
        expect(response.headers['access-control-expose-headers']).toMatch(/RateLimit-Policy/);
    });
});
