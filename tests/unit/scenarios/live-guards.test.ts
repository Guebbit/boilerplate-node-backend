/**
 * The live entry's three refusals (`scenarios/support/live-guards.ts`): it mounts an unauthenticated
 * control surface over real services, so each missing condition must stop it on its own.
 */

import { setEnvironment } from '@tests/environment';
import { assertLiveEntryAllowed } from '@scenarios/support/live-guards';

/** What an allowed start looks like: every case below removes exactly one of these. */
const ALLOWED = { NODE_ENV: 'development', NODE_E2E_RUN: '1', NODE_HOST: '127.0.0.1' };

describe('assertLiveEntryAllowed', () => {
    it.each(['127.0.0.1', '::1', 'localhost'])('starts for a development e2e run on %s', (host) => {
        setEnvironment({ ...ALLOWED, NODE_HOST: host });

        expect(() => assertLiveEntryAllowed()).not.toThrow();
    });

    it.each([
        ['a deployment', { NODE_ENV: 'production' }, 'NODE_ENV'],
        ['an unset NODE_ENV', { NODE_ENV: undefined }, 'NODE_ENV'],
        ['a run that is not an e2e run', { NODE_E2E_RUN: undefined }, 'NODE_E2E_RUN'],
        ['every interface', { NODE_HOST: '0.0.0.0' }, 'NODE_HOST'],
        ['no host at all', { NODE_HOST: undefined }, 'NODE_HOST']
    ])('refuses %s', (_label, change, named) => {
        setEnvironment({ ...ALLOWED, ...change });

        expect(() => assertLiveEntryAllowed()).toThrow(named);
    });

    it('names every refusal at once', () => {
        setEnvironment({ NODE_ENV: 'production', NODE_E2E_RUN: undefined, NODE_HOST: '0.0.0.0' });

        expect(() => assertLiveEntryAllowed()).toThrow(/NODE_ENV.*NODE_E2E_RUN.*NODE_HOST/);
    });
});
