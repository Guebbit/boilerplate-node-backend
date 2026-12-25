/**
 * @module
 * The paged-list controller, written once: `readInput(surface:'list')` → validate against the
 * query schema → run the service → answer its result → `catchAs`. Sibling of
 * `createSearchController`, kept separate because a search reads the body FIRST (letting one
 * controller serve `GET /x` and `POST /x/search`), while a list has no body to read — folding
 * the two would mean a `surface` knob on a factory whose whole subject is where input comes from.
 */

import type { Request, Response } from 'express';
import type { ZodType } from 'zod';
import { successResponse } from '@infrastructure/http/response';
import { readInput, type RequestInputDeclaration } from '@infrastructure/http/request';
import { catchAs, namedHandler, operationName, parseBody } from '@infrastructure/http/controller';

/** What makes one entity's list different from another's. */
export interface ListControllerSpec<TSchema extends ZodType, TResult> {
    /**
     * The entity, plural and camel-cased — `'inventoryLevels'`. Names the operation
     * (`getInventoryLevels`), so the log line, a stack trace and the generated tables in
     * `docs/modules/` agree with the handler.
     */
    entity: string;
    /**
     * The generated query schema with `page`/`pageSize` from `@infrastructure/http/schemas`, then
     * `.partial()`, since absent must stay absent for `normalizePagination` to own the defaults.
     * Those two take numbers only: the factory decodes the query's text first, through `numbers`.
     */
    schema: TSchema;
    /**
     * The fields a query string cannot type — the same declaration `readInput` takes, minus the
     * surface, which is `list` by definition here.
     */
    input?: Omit<RequestInputDeclaration<string>, 'surface'>;
    /**
     * Run the module's own query, given the validated input. Answers the bare payload — same
     * convention as {@link createSearchController}'s `runSearch` — since `successResponse` sends
     * it as the body as it is; a service pre-wrapping its own would be wrapping it twice.
     */
    runList: (parsed: TSchema['_output'], request: Request) => Promise<TResult>;
}

/**
 * Build a module's list controller.
 *
 * @param spec - the things that differ per entity
 * @returns the express handler, named for the entity it lists
 */
export const createListController = <TSchema extends ZodType, TResult>({
    entity,
    schema,
    input,
    runList
}: ListControllerSpec<TSchema, TResult>) => {
    // The name printed in stack traces, the request log line and `docs/modules/` — e.g. `getInventoryLevels`.
    const operation = operationName('get', entity);

    return namedHandler(operation, (request: Request, response: Response) => {
        /**
         * readInput merges the query string into one object per the `list` surface's rules
         * (docs/understand/request-input.md); parseBody then validates it against the query
         * schema, 422ing and returning undefined on failure.
         */
        // `page`/`pageSize` are numbers on the query; a caller's own `numbers` are added, never replaced.
        const parsed = parseBody(
            schema,
            readInput(request, {
                ...input,
                surface: 'list',
                numbers: ['page', 'pageSize', ...(input?.numbers ?? [])]
            }),
            response
        );
        if (!parsed) return Promise.resolve();

        // runList: the module's own query, given the validated input.
        return runList(parsed, request)
            .then((result) => {
                successResponse(response, result);
            })
            .catch(catchAs(response, operation)); // logs the failure under `operation`, then 500s
    });
};
