/**
 * What a personal token spends, through the real `express-rate-limit` middleware.
 *
 * A token has its own bucket (`apiKeyLimiter`, keyed on the token), is never refunded by the
 * address limit (an `sk_` key is), and spends its owner's budget wherever a module limits per
 * caller (`credentialOrAccountOf`): so a person with fifty tokens gets fifty buckets of requests but
 * no more from one address, and no more uploads or note writes than their session has.
 *
 * Built against a trivial app: the property belongs to the limiters, and `getAuth`'s own wiring is
 * `authorizations.test.ts`'s. The stand-in for `getAuth` sets what the real one sets for each kind.
 * Budgets are small and fixed per case through `withReloadedRateLimits`; a limiter reads its
 * options once, so each case loads a fresh copy.
 */
import express from 'express';
import supertest from 'supertest';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AuthContext, Caller } from '@types';
import { asStub } from '@tests/stub';
import { withReloadedRateLimits } from '@tests/rate-limit-harness';

/** One caller of the stand-in app: who, how, and from which address. */
interface Who {
    kind: 'session' | 'api_key' | 'personal_token';
    /** The credential's public id, for a key or a token. */
    credential?: string;
    /** The account behind it: the owner of a token, the maker of a key, the person of a session. */
    owner: string;
    address: string;
}

/** A token of the one owner the cases share. */
const TOKEN_A = { kind: 'personal_token', credential: 'pat_aaaaaaaa', owner: 'owner-1' } as const;

/** A second token of the same owner. */
const TOKEN_B = { kind: 'personal_token', credential: 'pat_bbbbbbbb', owner: 'owner-1' } as const;

/** The owner's own session. */
const SESSION = { kind: 'session', owner: 'owner-1' } as const;

/** An `sk_` key the same person made. */
const KEY_A = { kind: 'api_key', credential: 'sk_aaaaaaaa', owner: 'owner-1' } as const;

/** A second key of the same person. */
const KEY_B = { kind: 'api_key', credential: 'sk_bbbbbbbb', owner: 'owner-1' } as const;

/** The first of two addresses, so a case can send from one or from two. */
const HERE = '203.0.113.5';

/** The second address of a case. */
const THERE = '198.51.100.9';

/** The limiters of a fresh copy of the module, with the budgets a case asks for. */
const limitersWith = (budgets: { global?: number; apiKey?: number; uploads?: number }) =>
    withReloadedRateLimits(
        () => import('@infrastructure/http/middlewares/rate-limit'),
        {
            NODE_RATE_LIMIT_MAX: String(budgets.global ?? 1000),
            NODE_API_KEY_RATE_LIMIT_MAX: String(budgets.apiKey ?? 1000),
            NODE_UPLOAD_RATE_LIMIT_MAX: String(budgets.uploads ?? 1000)
        },
        (module) => ({
            rateLimiter: module.rateLimiter,
            apiKeyLimiter: module.apiKeyLimiter,
            uploadLimiter: module.uploadLimiter
        })
    );

/**
 * The app: the global brake, then the stand-in for `getAuth` (a credential then meets
 * `apiKeyLimiter`, as in the real one), then two routes.
 */
const appWith = async (budgets: Parameters<typeof limitersWith>[0]) => {
    const limiters = await limitersWith(budgets);
    const standIn: RequestHandler = (request: Request, response: Response, next: NextFunction) => {
        const kind = request.header('x-kind');
        const owner = request.header('x-owner') ?? 'nobody';
        if (kind === 'session') {
            request.authContext = asStub<AuthContext>({ id: owner });
            request.credentialKind = 'session';
            next();
            return;
        }
        request.credentialId = request.header('x-credential');
        if (kind === 'api_key') {
            // A key resolves a caller and no context, as `getAuth` leaves it.
            request.caller = asStub<Caller>({ id: request.credentialId });
            request.credentialKind = 'api_key';
        } else {
            request.authContext = asStub<AuthContext>({ id: owner });
            request.credentialKind = 'personal_token';
        }
        limiters.apiKeyLimiter(request, response, next);
    };

    const app = express();
    app.set('trust proxy', 1);
    app.use(limiters.rateLimiter);
    app.use(standIn);
    app.post('/route', (_request, response) => {
        response.status(200).json({});
    });
    app.post('/upload', limiters.uploadLimiter, (_request, response) => {
        response.status(200).json({});
    });
    return app;
};

/** One request: its status and the policy that refused it, if one did. */
const send = async (
    app: express.Express,
    who: Pick<Who, 'kind' | 'owner' | 'credential'>,
    address: string,
    route = '/route'
): Promise<{ status: number; policy?: string }> => {
    const response = await supertest(app)
        .post(route)
        .set({
            'x-forwarded-for': address,
            'x-kind': who.kind,
            'x-owner': who.owner,
            ...(who.credential && { 'x-credential': who.credential })
        });
    const body = response.body as { errors?: { details?: { policy?: string } }[] };
    return { status: response.status, policy: body.errors?.[0]?.details?.policy };
};

/** The status alone, for a case that does not care which policy refused. */
const statusOf = (...args: Parameters<typeof send>): Promise<number> =>
    send(...args).then((sent) => sent.status);

/** `express-rate-limit` refunds on the response's `finish`; give that one turn of the loop. */
const settle = (): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, 25);
    });

describe('a personal token and the rate limits', () => {
    it('stops one token at its own limit while another of the same owner, from another address, still answers', async () => {
        const app = await appWith({ apiKey: 2 });

        // The token answers before it is stopped: the 429 below is its limit, not a closed door.
        const first = await send(app, TOKEN_A, HERE);
        const second = await send(app, TOKEN_A, HERE);
        const third = await send(app, TOKEN_A, HERE);

        expect([first.status, second.status, third.status]).toEqual([200, 200, 429]);
        expect(third.policy).toBe('api-key');
        expect(await statusOf(app, TOKEN_B, THERE)).toBe(200);
    });

    it('shares the address limit between two tokens of one address, stopping them together below either own limit', async () => {
        const app = await appWith({ global: 3, apiKey: 10 });

        const statuses = [
            await statusOf(app, TOKEN_A, HERE),
            await statusOf(app, TOKEN_B, HERE),
            await statusOf(app, TOKEN_A, HERE)
        ];
        const stopped = await send(app, TOKEN_B, HERE);

        expect(statuses).toEqual([200, 200, 200]);
        expect(stopped).toEqual({ status: 429, policy: 'global' });
        // Another address is another bucket: the limit was the address's, not the tokens'.
        expect(await statusOf(app, TOKEN_B, THERE)).toBe(200);
    });

    it("spends one upload budget across two tokens of one owner and the owner's session", async () => {
        const app = await appWith({ uploads: 2 });

        const first = await send(app, TOKEN_A, HERE, '/upload');
        const second = await send(app, TOKEN_B, THERE, '/upload');
        const sessionOver = await send(app, SESSION, '192.0.2.77', '/upload');

        expect([first.status, second.status]).toEqual([200, 200]);
        expect(sessionOver).toEqual({ status: 429, policy: 'uploads' });
    });

    it('keeps another owner’s uploads out of that budget', async () => {
        const app = await appWith({ uploads: 1 });

        expect(await statusOf(app, TOKEN_A, HERE, '/upload')).toBe(200);
        expect(await statusOf(app, TOKEN_A, HERE, '/upload')).toBe(429);
        expect(await statusOf(app, { ...TOKEN_A, owner: 'owner-2' }, HERE, '/upload')).toBe(200);
    });
});

describe('an sk_ key and the rate limits stay as they were', () => {
    it('is refunded by the address limit, which a token on the same address is not', async () => {
        const app = await appWith({ global: 1 });

        const keyStatuses: number[] = [];
        for (let index = 0; index < 3; index++) {
            keyStatuses.push(await statusOf(app, KEY_A, HERE));
            await settle();
        }
        const tokenFirst = await send(app, TOKEN_A, THERE);
        await settle();
        const tokenSecond = await send(app, TOKEN_A, THERE);

        expect(keyStatuses).toEqual([200, 200, 200]);
        expect(tokenFirst.status).toBe(200);
        expect(tokenSecond).toEqual({ status: 429, policy: 'global' });
    });

    it('keeps a bucket of its own beside its owner’s other key', async () => {
        const app = await appWith({ apiKey: 2 });

        const statuses = [
            await statusOf(app, KEY_A, HERE),
            await statusOf(app, KEY_A, HERE),
            await statusOf(app, KEY_A, HERE)
        ];

        expect(statuses).toEqual([200, 200, 429]);
        expect(await statusOf(app, KEY_B, HERE)).toBe(200);
    });

    it('keeps an upload budget of its own, apart from its owner’s session', async () => {
        const app = await appWith({ uploads: 1 });

        expect(await statusOf(app, KEY_A, HERE, '/upload')).toBe(200);
        expect(await statusOf(app, SESSION, THERE, '/upload')).toBe(200);
        expect(await statusOf(app, KEY_A, HERE, '/upload')).toBe(429);
        expect(await statusOf(app, KEY_B, HERE, '/upload')).toBe(200);
    });
});
