/**
 * `createListController` — the paged-list shape. Pins the decode the factory owns: `page` and
 * `pageSize` are numbers on the query, and a caller's own `numbers` are added to them.
 */
import { z } from 'zod';
import type { Request, Response } from 'express';
import { asStub } from '@tests/stub';
import { pageSchema } from '@infrastructure/http/schemas';
import { createListController } from '@infrastructure/surfaces/create-list-controller';

describe('createListController — query numbers', () => {
    it("decodes ?page=2 and a caller's own numbers field together", async () => {
        const runList = jest.fn().mockResolvedValue({ items: [] });
        const handler = createListController({
            entity: 'widgets',
            schema: z.object({ page: pageSchema, dueWithin: z.number().optional() }),
            input: { numbers: ['dueWithin'] },
            runList
        });

        await handler(
            asStub<Request>({
                params: {},
                query: { page: '2', dueWithin: '3' },
                body: undefined,
                is: () => false
            }),
            asStub<Response>({
                setHeader: jest.fn(),
                getHeader: jest.fn(),
                removeHeader: jest.fn(),
                status: jest.fn().mockReturnThis(),
                json: jest.fn().mockReturnThis()
            })
        );

        expect(runList.mock.calls[0]?.[0]).toEqual({ page: 2, dueWithin: 3 });
    });
});
