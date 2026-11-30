/**
 * The app as a client sees it, with no module-specific helper attached.
 *
 * `src/app.ts`'s `createApp()` builds the fully mounted express app synchronously and
 * starts no server, no Mongo connection, no Redis and no queue. Kept apart from `http.ts` so a
 * test that needs only the app survives a build that leaves out the modules `http.ts` imports.
 */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { createApp } from '../../src/app';

/** The one instance every test in this process shares — see this file's own docblock. */
const { app } = createApp();

/** A fresh supertest agent against the app, for one request. */
export const api = () => request(app);

/**
 * The same app on a real listening socket, for a test that must keep a response open (a live
 * stream) and read it from a plain `node:http` client. The caller closes it, with
 * `closeAllConnections()` first if streams are still held.
 */
export const listen = (): Promise<{ server: Server; port: number }> =>
    new Promise((resolve) => {
        // Port 0: the OS picks a free one.
        const server = createServer(app).listen(0, () => {
            resolve({ server, port: (server.address() as AddressInfo).port });
        });
    });
