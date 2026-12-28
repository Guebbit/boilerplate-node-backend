// requires-module: account, users
/**
 * @module
 * The demo boots in one order: the fake `Date` first, the models after it
 * (`scenarios/run-server.ts`). A Mongoose list of dates compiled then can lose its date caster,
 * and a write that works everywhere else is refused. This file loads the app in that order.
 */

import request from 'supertest';
import { installDemoClock } from '@scenarios/support/demo-clock';
import { setupTestDb } from '@tests/setup-test-db';

setupTestDb();

describe('the app, loaded after the demo clock', () => {
    let clock: ReturnType<typeof installDemoClock>;

    beforeAll(() => {
        clock = installDemoClock();
    });

    afterAll(() => {
        clock.uninstall();
    });

    it('signs a visitor up', async () => {
        // Not a static import: that would load the models before the clock.
        const { createApp } = await import('../../../src/app');

        const response = await request(createApp().app).post('/account/signup').send({
            email: 'demo-clock@example.com',
            username: 'democlock',
            password: 'Confirm_Me_Later1!',
            passwordConfirm: 'Confirm_Me_Later1!',
            termsAccepted: true
        });

        expect(response.status).toBe(201);
    });
});
