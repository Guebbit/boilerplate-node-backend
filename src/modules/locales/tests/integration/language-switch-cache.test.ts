/**
 * @module
 * Switching a language off or on must reach the next anonymous reader of what is cached about it:
 * the language manifest and the language's dictionary.
 *
 * The core twin of `tests/integration/translation-cache-invalidation.test.ts`, which proves the
 * same rule on the shop's cached product read (the example entity is read uncached, so it has no
 * stored answer to go stale). Double and shape as in `locale-cache-invalidation.test.ts`: the cache
 * adapter is a Map with Redis's two families, and the assertion is that the CACHED RESPONSE
 * disappears, not that an invalidation was called.
 */

jest.mock('@infrastructure/adapters/cache', () => {
    const actual = jest.requireActual('@infrastructure/adapters/cache');

    const responses = new Map<string, string>();
    const tagged = new Map<string, Set<string>>();

    const invalidateCacheTags = (tags: string[]) => {
        let deleted = 0;
        for (const tag of tags) {
            for (const key of tagged.get(tag) ?? []) {
                responses.delete(key);
                deleted += 1;
            }
            tagged.delete(tag);
        }
        /**
         * The real adapter reports whether the cache was reached, so the middleware can count
         * a write whose stale response survived it. This fake always reaches.
         */
        return Promise.resolve({ deleted, reachable: true });
    };

    return {
        ...actual,
        getCacheValue: (key: string) => Promise.resolve(responses.get(key)),
        setCacheValue: (key: string, value: string, ttlSeconds: number, tags: string[] = []) => {
            // The real adapter's guard: a non-positive TTL means "do not cache this at all".
            if (ttlSeconds <= 0) return Promise.resolve();

            responses.set(key, value);
            for (const tag of tags) {
                const members = tagged.get(tag) ?? new Set<string>();
                members.add(key);
                tagged.set(tag, members);
            }
            return Promise.resolve();
        },
        invalidateCacheTags,
        /**
         * The real `invalidateCacheTagsLogged` calls `invalidateCacheTags` through its own
         * module-local binding, which `jest.requireActual` captures before this factory ever
         * runs — so overriding the export above does not reach it. Redeclared here against the
         * same double, or every write "succeeds" against the real (unreachable) Redis instead.
         */
        invalidateCacheTagsLogged: (tags: string[]) =>
            invalidateCacheTags(tags).then(() => undefined)
    };
});

import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';

setupTestDb();

/** RFC 9211: `fwd=miss` is a miss, `hit; ttl=N` a hit. */
const cacheOf = (response: { headers: Record<string, string> }) =>
    response.headers['cache-status'].includes('fwd=miss') ? 'MISS' : 'HIT';

describe('switching a language off or on re-renders what is cached about it', () => {
    it('drops a switched-off language from the cached manifest and dictionary, and brings it back on', async () => {
        const { bearer } = await authenticateAs('admin');
        await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'pt', name: 'Portuguese', nativeName: 'Português' })
            .expect(201);
        await api()
            .post('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: 'cart.title', value: 'Carrinho' });
        const tags = () =>
            api()
                .get('/locales')
                .then((response) =>
                    (response.body.locales as { tag: string }[]).map((item) => item.tag)
                );

        // Warm both reads, and prove the second is a hit so a later miss means something.
        await api().get('/locales/pt/messages');
        await api().get('/locales');
        expect(cacheOf(await api().get('/locales/pt/messages'))).toBe('HIT');
        expect(cacheOf(await api().get('/locales'))).toBe('HIT');
        expect(await tags()).toContain('pt');

        // Switching it off must not leave the cached language served.
        await api().post('/locales/pt/deactivate').set('Authorization', bearer).expect(200);
        const dictionary = await api().get('/locales/pt/messages');
        expect(cacheOf(dictionary)).toBe('MISS');
        expect(dictionary.status).toBe(404);
        expect(await tags()).not.toContain('pt');

        // Switching it back on must not leave the cached absence served in its place.
        await api().post('/locales/pt/activate').set('Authorization', bearer).expect(200);
        const again = await api().get('/locales/pt/messages');
        expect(cacheOf(again)).toBe('MISS');
        expect(again.body.messages).toEqual({ cart: { title: 'Carrinho' } });
        expect(await tags()).toContain('pt');
    });
});
