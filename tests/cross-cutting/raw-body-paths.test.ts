// requires-any-module
/**
 * Every module's `rawBodyPaths` must resolve to a route actually mounted on that module's own
 * router. `app/security.ts` composes these into the JSON parser's raw-body allowlist by string
 * concatenation with the first mount's `basePath` alone — a typo here silently disables signature verification for
 * that route, with no error anywhere: the path just never matches, `express.json()` re-encodes the
 * body before the module ever sees it, and every signature check downstream fails against bytes
 * that are no longer the ones the caller signed.
 */
import { enabledModules } from '../../src/modules';
import { routeSignatures } from '@tests/routes';

describe('rawBodyPaths', () => {
    it('resolves every declared path to a route mounted on the same module’s router', () => {
        const dangling = enabledModules.flatMap((appModule) => {
            const paths = appModule.rawBodyPaths ?? [];
            if (paths.length === 0) return [];

            const mounted = new Set(
                (appModule.mounts?.[0] ? routeSignatures(appModule.mounts[0].routes) : []).map(
                    (signature) => signature.split(' ', 2)[1]
                )
            );

            /**
             * A declared path also covers the routes under it (`/webhook` covers
             * `/webhook/:provider`): the allowlist matches at a segment boundary, prefix included.
             */
            const covers = (path: string): boolean =>
                [...mounted].some((route) => route === path || route.startsWith(`${path}/`));

            return paths
                .filter((path) => !covers(path))
                .map(
                    (path) =>
                        `${appModule.name}: rawBodyPaths declares "${path}", which no route on its own router mounts`
                );
        });

        expect(dangling).toEqual([]);
    });
});
