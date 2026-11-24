/**
 * @module
 * The three refusals of the live entry (`scenarios/run-live.ts`), which mounts `/__test/*` over a
 * real Mongo, Redis and RabbitMQ and answers them without a login.
 *
 * Each one alone is not enough: a developer's machine is relaxed too, and a bound `0.0.0.0` with
 * `NODE_E2E_RUN` unset is somebody's staging copy. All three together mean "a CI runner or a
 * laptop, started on purpose, reachable by this host only".
 *
 * @see docs/build/demo-profile.md#the-live-entry
 */

import { mailConfig } from '@infrastructure/adapters/config';
import { isRelaxedEnvironment, serverConfig } from '@infrastructure/runtime/config';

/** The only `NODE_HOST` values that keep the unauthenticated control surface on this machine. */
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['127.0.0.1', '::1', 'localhost']);

/**
 * Refuse to start unless this is a relaxed environment, an e2e run, and bound to loopback.
 *
 * @throws {Error} naming every refusal at once, so one start fixes them all
 */
export const assertLiveEntryAllowed = (): void => {
    const refusals = [
        ...(isRelaxedEnvironment()
            ? []
            : ['NODE_ENV is not `development` or `test`: this entry never runs on a deployment']),
        ...(mailConfig().NODE_E2E_RUN
            ? []
            : ['NODE_E2E_RUN is not set: start it with `npm run e2e:live`']),
        ...(LOOPBACK_HOSTS.has(serverConfig().NODE_HOST ?? '')
            ? []
            : [
                  'NODE_HOST must be a loopback address (`localhost` is one): `/__test/*` has no login'
              ])
    ];

    if (refusals.length > 0)
        throw new Error(`live entry refused to start: ${refusals.join('; ')}.`);
};
