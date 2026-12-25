/**
 * `createSearchController` — the search-controller shape every list-and-search module shares.
 * Pins what the factory owns: `id` as a batch (a repeated key is not collapsed to its first
 * entry), the sort grammar, the module overlay, and the refusal and failure answers.
 */
import { z } from 'zod';
import type { Request, Response } from 'express';
import { asStub } from '@tests/stub';
import { pageSchema } from '@infrastructure/http/schemas';
import { createSearchController } from '@infrastructure/surfaces/create-search-controller';

/** The query schema the controller validates with. */
const schema = z.object({ id: z.array(z.string()).optional() });

/** A request stub; a case overrides only the fields it tests. */
const makeRequest = (query: unknown) =>
    asStub<Request>({
        params: {},
        query,
        body: undefined,
        is: () => false
    });

/** A response stub that records what the code under test sets and sends. */
const makeResponse = () =>
    asStub<Response>({
        setHeader: jest.fn(),
        getHeader: jest.fn(),
        removeHeader: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
    });

describe('createSearchController — id is a batch filter, not a lookup', () => {
    it('reads a repeated query key as every id, not just the first', async () => {
        const runSearch = jest.fn().mockResolvedValue({ items: [] });
        const handler = createSearchController({ entity: 'widgets', schema, runSearch });

        await handler(makeRequest({ id: ['a', 'b'] }), makeResponse());

        expect(runSearch).toHaveBeenCalledWith(
            expect.objectContaining({ id: ['a', 'b'] }),
            expect.anything()
        );
    });

    it('reads a single query value as a one-element array', async () => {
        const runSearch = jest.fn().mockResolvedValue({ items: [] });
        const handler = createSearchController({ entity: 'widgets', schema, runSearch });

        await handler(makeRequest({ id: 'a' }), makeResponse());

        expect(runSearch).toHaveBeenCalledWith(
            expect.objectContaining({ id: ['a'] }),
            expect.anything()
        );
    });
});

/** The shared paging scalar, as a module's query schema carries it. */
const pagedSchema = z.object({ page: pageSchema });

describe('createSearchController — page is a number', () => {
    it('decodes ?page=2 from the query', async () => {
        const runSearch = jest.fn().mockResolvedValue({ items: [] });

        await createSearchController({ entity: 'widgets', schema: pagedSchema, runSearch })(
            makeRequest({ page: '2' }),
            makeResponse()
        );

        expect(runSearch.mock.calls[0]?.[0]).toEqual({ page: 2 });
    });

    it('answers 422 to a body page sent as text', async () => {
        const runSearch = jest.fn();
        const response = makeResponse();
        const request = asStub<Request>({
            params: {},
            query: {},
            body: { page: '2' },
            is: () => false
        });

        await createSearchController({ entity: 'widgets', schema: pagedSchema, runSearch })(
            request,
            response
        );

        expect(response.status).toHaveBeenCalledWith(422);
        expect(runSearch).not.toHaveBeenCalled();
    });
});

/** A schema mirroring the contract's sort grammar: 1-3 tokens of an enum, plus the overlaid `userId`. */
const sortSchema = z.object({
    sort: z
        .array(z.enum(['price', '-price', 'title']))
        .min(1)
        .max(3)
        .optional(),
    userId: z.string().optional()
});

describe('createSearchController — the module overlay', () => {
    it('lets the overlay beat the caller: a query userId is replaced by the overlay value', async () => {
        const runSearch = jest.fn().mockResolvedValue({ items: [] });
        const handler = createSearchController({
            entity: 'widgets',
            schema: sortSchema,
            extendInput: () => ({ userId: 'from-session' }),
            runSearch
        });

        await handler(makeRequest({ userId: 'someone-else' }), makeResponse());

        expect(runSearch.mock.calls[0]?.[0]).toEqual({ userId: 'from-session' });
    });

    it('hands the overlay split sort tokens, not the raw CSV', async () => {
        const extendInput = jest.fn(() => ({}));
        const handler = createSearchController({
            entity: 'widgets',
            schema: sortSchema,
            extendInput,
            runSearch: jest.fn().mockResolvedValue({ items: [] })
        });

        await handler(makeRequest({ sort: 'price,-price' }), makeResponse());

        expect(extendInput).toHaveBeenCalledWith(
            expect.objectContaining({ sort: ['price', '-price'] }),
            expect.anything()
        );
    });
});

describe('createSearchController — the answer', () => {
    it('answers 200 with the search result as the body', async () => {
        const response = makeResponse();

        await createSearchController({
            entity: 'widgets',
            schema: sortSchema,
            runSearch: jest.fn().mockResolvedValue({ items: ['a'] })
        })(makeRequest({}), response);

        expect(response.status).toHaveBeenCalledWith(200);
        expect(response.json).toHaveBeenCalledWith({ items: ['a'] });
    });
});

describe('createSearchController — refusals and failures', () => {
    it('answers 422 and never searches for a body sort of []', async () => {
        const runSearch = jest.fn();
        const response = makeResponse();
        const request = asStub<Request>({
            params: {},
            query: {},
            body: { sort: [] },
            is: () => false
        });

        await createSearchController({ entity: 'widgets', schema: sortSchema, runSearch })(
            request,
            response
        );

        expect(response.status).toHaveBeenCalledWith(422);
        expect(runSearch).not.toHaveBeenCalled();
    });

    it.each([
        ['a CSV inside an item', ['-price,title']],
        ['a padded token', [' price']],
        ['a bare string', '-price'],
        ['an empty string', '']
    ])('answers 422 for a body sort of %s: only the query is split', async (_label, sort) => {
        const runSearch = jest.fn();
        const response = makeResponse();
        const request = asStub<Request>({ params: {}, query: {}, body: { sort }, is: () => false });

        await createSearchController({ entity: 'widgets', schema: sortSchema, runSearch })(
            request,
            response
        );

        expect(response.status).toHaveBeenCalledWith(422);
        expect(runSearch).not.toHaveBeenCalled();
    });

    it.each([
        ['a CSV', '-price,title', ['-price', 'title']],
        ['a repeated key', ['price', 'title'], ['price', 'title']]
    ])('searches for a query sort of %s', async (_label, sort, expected) => {
        const runSearch = jest.fn().mockResolvedValue({ items: [] });

        await createSearchController({ entity: 'widgets', schema: sortSchema, runSearch })(
            makeRequest({ sort }),
            makeResponse()
        );

        expect(runSearch.mock.calls[0]?.[0]).toMatchObject({ sort: expected });
    });

    it('answers 422 and never searches for a token outside the enum', async () => {
        const runSearch = jest.fn();
        const response = makeResponse();

        await createSearchController({ entity: 'widgets', schema: sortSchema, runSearch })(
            makeRequest({ sort: 'zzz' }),
            response
        );

        expect(response.status).toHaveBeenCalledWith(422);
        expect(runSearch).not.toHaveBeenCalled();
    });

    it('answers 500 once, and no 200, when the search rejects', async () => {
        const response = makeResponse();

        await createSearchController({
            entity: 'widgets',
            schema: sortSchema,
            runSearch: () => Promise.reject(new Error('db down'))
        })(makeRequest({}), response);

        expect(response.status).toHaveBeenCalledTimes(1);
        expect(response.status).toHaveBeenCalledWith(500);
        expect(response.status).not.toHaveBeenCalledWith(200);
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'about:blank', status: expect.any(Number) })
        );
    });

    it.each([',', ' '])('passes a blank sort %p on with no sort key at all', async (blank) => {
        const runSearch = jest.fn().mockResolvedValue({ items: [] });

        await createSearchController({ entity: 'widgets', schema: sortSchema, runSearch })(
            makeRequest({ sort: blank }),
            makeResponse()
        );

        expect(runSearch.mock.calls[0]?.[0]).not.toHaveProperty('sort');
    });
});
