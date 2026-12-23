import express from 'express';
import supertest from 'supertest';
import type { Request, RequestHandler } from 'express';
import type { AuthContext, Caller } from '@types';
import { asStub } from '@tests/stub';
import { withReloadedRateLimits } from '@tests/rate-limit-harness';

/**
 * The note create budget refuses with a real 429 once a caller has spent it, and counts the api
 * key, not its owner: two keys of one owner, and the owner's own session, each keep a bucket. A
 * personal token IS its owner, so it spends the owner's bucket, whichever token it is.
 * `tests/unit/routes.test.ts` mocks the limiter; only a request through `express-rate-limit`
 * shows the refusal. Built against a trivial handler: the property belongs to the limiter, and
 * the real route's mount is `routes.test.ts`'s.
 */

/**
 * Stands in for `getAuth`: `x-key` names a credential (a key resolves a `caller` and no
 * `authContext`, as the real one does), `x-token` names a personal token (its owner's `authContext`
 * and the token's id), else `x-account` names a session. `x-owner` is the account behind the key.
 */
const asCallerOfHeaders: RequestHandler = (request: Request, _response, next) => {
    const key = request.header('x-key');
    const token = request.header('x-token');
    if (key !== undefined) {
        request.credentialId = key;
        request.credentialKind = 'api_key';
        request.caller = asStub<Caller>({ id: request.header('x-owner') ?? 'nobody' });
    } else if (token === undefined) {
        request.authContext = asStub<AuthContext>({ id: request.header('x-account') ?? 'nobody' });
        request.credentialKind = 'session';
    } else {
        request.credentialId = token;
        request.credentialKind = 'personal_token';
        request.authContext = asStub<AuthContext>({ id: request.header('x-account') ?? 'nobody' });
    }
    next();
};

describe('the note creation budget', () => {
    it("counts per key, so a second key of the same owner and the owner's session keep their own", async () => {
        const reloaded = await withReloadedRateLimits(
            () => import('@modules/notes/rate-limits'),
            { NODE_NOTE_RATE_LIMIT_MAX: '2' },
            (module) => module.createNoteLimiter
        );
        const app = express();
        app.use(asCallerOfHeaders);
        app.post('/route', reloaded, (_request, response) => {
            response.status(200).json({ success: true });
        });
        const attempt = (headers: Record<string, string>) =>
            supertest(app)
                .post('/route')
                .set(headers)
                .then((response) => response.status);
        const keyA = { 'x-key': 'key-a', 'x-owner': 'owner-1' };
        const keyB = { 'x-key': 'key-b', 'x-owner': 'owner-1' };

        const statuses: number[] = [];
        for (let index = 0; index < 4; index++) statuses.push(await attempt(keyA));

        expect(statuses).toEqual([200, 200, 429, 429]);
        expect(await attempt(keyB)).toBe(200);
        expect(await attempt({ 'x-account': 'owner-1' })).toBe(200);
    });

    it('counts a personal token against its owner, so tokens and the session share one bucket', async () => {
        const reloaded = await withReloadedRateLimits(
            () => import('@modules/notes/rate-limits'),
            { NODE_NOTE_RATE_LIMIT_MAX: '2' },
            (module) => module.createNoteLimiter
        );
        const app = express();
        app.use(asCallerOfHeaders);
        app.post('/route', reloaded, (_request, response) => {
            response.status(200).json({ success: true });
        });
        const attempt = (headers: Record<string, string>) =>
            supertest(app)
                .post('/route')
                .set(headers)
                .then((response) => response.status);

        const statuses = [
            await attempt({ 'x-token': 'pat_aaaaaaaa', 'x-account': 'owner-1' }),
            await attempt({ 'x-token': 'pat_bbbbbbbb', 'x-account': 'owner-1' }),
            await attempt({ 'x-account': 'owner-1' })
        ];

        expect(statuses).toEqual([200, 200, 429]);
        expect(await attempt({ 'x-token': 'pat_aaaaaaaa', 'x-account': 'owner-2' })).toBe(200);
    });
});
