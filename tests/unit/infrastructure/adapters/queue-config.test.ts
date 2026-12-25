/**
 * @module
 * The queue slice's boot check: a deployment that builds its broker URL from parts refuses
 * RabbitMQ's shipped `guest` login, whether written out or left to the default.
 */

import { queueConfig } from '@infrastructure/adapters/config';
import { assertConfigIn } from '@infrastructure/config/define';

/** The variables a boot with this environment would refuse, by name. */
const refused = (environment: Record<string, string>) =>
    queueConfig.slice.inspect({ NODE_ENV: 'production', ...environment }).presence;

/** The smallest environment that builds a URL from parts. */
const PARTS = { NODE_RABBITMQ_HOST: 'broker.internal', NODE_RABBITMQ_PORT: '5672' };

describe('queue config: the broker login of a deployment', () => {
    it('refuses to boot on an unset login, which would become `guest`', () => {
        expect(() =>
            assertConfigIn([queueConfig.slice], { NODE_ENV: 'production', ...PARTS })
        ).toThrow(/NODE_RABBITMQ_USER, NODE_RABBITMQ_PASSWORD/);
    });

    it.each([
        ['password', { NODE_RABBITMQ_USER: 'app', NODE_RABBITMQ_PASSWORD: 'guest' }],
        ['user', { NODE_RABBITMQ_USER: 'guest', NODE_RABBITMQ_PASSWORD: 's3cret' }]
    ])('refuses a `guest` %s that is written out', (part, login) => {
        expect(refused({ ...PARTS, ...login })).toEqual([`NODE_RABBITMQ_${part.toUpperCase()}`]);
    });

    it('accepts a login of its own', () => {
        expect(
            refused({ ...PARTS, NODE_RABBITMQ_USER: 'app', NODE_RABBITMQ_PASSWORD: 's3cret' })
        ).toEqual([]);
    });

    it.each([
        ['a ready-made URL', { ...PARTS, NODE_RABBITMQ_URL: 'amqp://queue:5672' }],
        ['no port, so no broker', { NODE_RABBITMQ_HOST: 'broker.internal' }],
        ['a queue switched off', { ...PARTS, NODE_RABBITMQ_ENABLED: '0' }],
        ['a developer machine', { ...PARTS, NODE_ENV: 'development' }]
    ])('asks for nothing with %s', (_case, environment) => {
        expect(refused(environment)).toEqual([]);
    });
});
