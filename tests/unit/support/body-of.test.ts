import * as zod from 'zod';
import { GetHealth200Response } from '@api/schemas.zod';
import { bodyOf } from '@tests/body-of';

/** A response carrying only what `bodyOf` reads. */
const respond = (status: number, body: unknown) => ({ status, body });

/** A ping answer that fits `GetHealth200Response`, the per-status schema of a route the app tier owns. */
const SESSION = { status: 'ok' };

describe('bodyOf', () => {
    it('returns the body when the status is the one the schema stands for', () => {
        const body = bodyOf(respond(200, SESSION), GetHealth200Response);

        expect(body).toEqual({ status: 'ok' });
    });

    it('refuses another status, naming both and the body', () => {
        expect(() => bodyOf(respond(401, { success: false }), GetHealth200Response)).toThrow(
            /expected 200, got 401.*success/
        );
    });

    it('refuses a body the schema does not accept', () => {
        expect(() =>
            bodyOf(respond(200, { ...SESSION, extra: 1 }), GetHealth200Response)
        ).toThrow();
    });

    it('refuses a schema that is not a per-status response', () => {
        expect(() => bodyOf(respond(200, SESSION), zod.object({}))).toThrow(
            /per-status response schema/
        );
    });
});
