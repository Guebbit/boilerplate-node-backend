/**
 * The app as a client sees it, with no module-specific helper attached.
 *
 * `src/app.ts`'s `createApp()` builds the fully mounted express app synchronously and
 * starts no server, no Mongo connection, no Redis and no queue. Kept apart from `http.ts` so a
 * test that needs only the app survives a build that leaves out the modules `http.ts` imports.
 */
import request from 'supertest';
import { createApp } from '../../src/app';

/** The one instance every test in this process shares — see this file's own docblock. */
const { app } = createApp();

/** A fresh supertest agent against the app, for one request. */
export const api = () => request(app);
