/**
 * The app as a client sees it, with no module-specific helper attached.
 *
 * `src/app.ts`'s `createApp()` builds the fully mounted express app synchronously and
 * starts no server, no Mongo connection, no Redis and no queue. Kept apart from the HTTP harness so a
 * test that needs only the app survives a build that leaves out the modules the HTTP harness imports.
 */
import request from 'supertest';
import { createApp, type AppOptions } from '../../src/app';

/** The one instance every test in this process shares — see this file's own docblock. */
const { app } = createApp();

/** A fresh supertest agent against the app, for one request. */
export const api = () => request(app);

/**
 * A fresh supertest agent over a NEW app built with these environment overrides, for a test whose
 * subject is what the environment decides at boot (`NODE_ADMIN_KEY`). Process-wide like the
 * config slices: the last app built wins.
 *
 * @param env - the variables to build the app with (`undefined` unsets one)
 */
export const apiWithEnv = (env: NonNullable<AppOptions['env']>) => request(createApp({ env }).app);
