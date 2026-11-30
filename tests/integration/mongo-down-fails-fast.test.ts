/**
 * A Mongo outage mid-run answers a read with a 503 within seconds, not after the driver's 30 s.
 *
 * Own `mongod`, not the suite's shared one: this test stops it. The connection is opened the way
 * the web process opens it (`createApp().boot()`), THEN the server goes away — a connection
 * that never opened would instead retry for minutes at boot, which is another behaviour.
 */
import mongoose from 'mongoose';
import { startInProcessMongod } from '@scenarios/support/ephemeral-mongod';
import type { EphemeralMongo } from '@scenarios/support/ephemeral-mongo';
import { stopDatabase } from '@infrastructure/runtime/database';
import { setEnvironment } from '@tests/environment';
import { JEST_DRIVER_OPTIONS } from '@tests/database';
import { api } from '@tests/api';
import { createApp } from '../../src/app';

/** The whole answer, including the wait for a server, must fit in this (the limit is 5 s). */
const ANSWER_BUDGET_MS = 6000;

/** The mongod this test owns; undefined once stopped. */
let server: EphemeralMongo | undefined;

beforeAll(
    () =>
        startInProcessMongod(undefined).then((started) => {
            server = started;
            setEnvironment({ NODE_DB_URI: started.uri });
            /**
             * `start()` keeps its own options; jest's sandbox only needs the driver's `os` handed
             * in beside them (see `JEST_DRIVER_OPTIONS`), or the handshake never completes.
             */
            const realConnect = mongoose.connect.bind(mongoose);
            jest.spyOn(mongoose, 'connect').mockImplementation((uri, options) =>
                realConnect(uri, { ...JEST_DRIVER_OPTIONS, ...options })
            );
            return createApp().boot();
        }),
    120_000
);

afterAll(() => stopDatabase().then(() => server?.stop()));

describe('Mongo goes away while the app runs', () => {
    it('answers a read with 503 and Retry-After inside the server-selection limit', async () => {
        await server?.stop();
        server = undefined;
        const startedAt = Date.now();

        const response = await api().get('/notes/65dc8a99604c307b702b5ccc');

        expect(response.status).toBe(503);
        expect(response.headers['retry-after']).toBeDefined();
        expect(Date.now() - startedAt).toBeLessThan(ANSWER_BUDGET_MS);
        expect(mongoose.connection.readyState).not.toBe(1);
    }, 30_000);
});
