import cookieParser from 'cookie-parser';
import express from 'express';
import supertest from 'supertest';
import { readSessionCookie, SESSION_COOKIE } from '@kernel/cookies';

/**
 * cookie-parser turns a `j:`-prefixed cookie into parsed JSON, so `<session cookie>=j:{"$ne":null}`
 * would reach a controller as an object. Reading the cookie must yield a string or nothing, or the
 * object goes on to a Mongo filter (or a string method) and answers 500.
 *
 * Driven on a bare express app with cookie-parser mounted, as the real one has it, so the reader
 * is what is under test and not a sign-in module.
 */

/** A bare app answering what the session-cookie reader makes of the request. */
const app = express();

app.use(cookieParser());
app.get('/read', (request, response) => {
    response.status(200).json({ session: readSessionCookie(request) ?? null });
});

describe('a j: cookie on a credential read', () => {
    it('is read as "no session", not as an object', async () => {
        const response = await supertest(app)
            .get('/read')
            .set('Cookie', `${SESSION_COOKIE}=${encodeURIComponent('j:{"$ne":null}')}`);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ session: null });
    });

    it('is still read as the string it is for an ordinary value', async () => {
        const response = await supertest(app)
            .get('/read')
            .set('Cookie', `${SESSION_COOKIE}=ses_abc`);

        expect(response.body).toEqual({ session: 'ses_abc' });
    });
});
