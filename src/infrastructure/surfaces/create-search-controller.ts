/**
 * @module
 * The search-controller shape shared by every list-and-search module, each exposing `GET /x` and
 * `POST /x/search` behind one controller: `readInput(surface:'search')` → merge in whatever the
 * module needs decoded → `parseBody` against its own schema → run the search →
 * `successResponse` → `catchAs`. Only the extra query fields and the search itself differ per
 * module.
 */

import type { Request, Response } from 'express';
import type { ZodType } from 'zod';
import { successResponse } from '@infrastructure/http/response';
import { readInput } from '@infrastructure/http/request';
import { catchAs, namedHandler, operationName, parseBody } from '@infrastructure/http/controller';

/** What makes one entity's search different from another's. */
export interface SearchControllerSpec<TSchema extends ZodType, TResult> {
    /**
     * The entity, plural — `'notes'`. Used to name the operation (`getNotes`), so a stack
     * trace and the generated module-surface tables in `docs/modules/` agree with the handler.
     */
    entity: string;
    /** The Zod schema the merged input is validated against. */
    schema: TSchema;
    /**
     * Fields to overlay onto `readInput`'s result before validation — coercions or request-derived
     * values (`callerScope`'s admin check, a multi-value query param picked down to one) that a
     * plain field list cannot express. Returns only the overlay, not the whole merged object.
     * Omitted when a module needs no such thing.
     */
    extendInput?: (input: Record<string, unknown>, request: Request) => Record<string, unknown>;
    /** Run the module's own search, given the validated input and the request it came from. */
    runSearch: (parsed: TSchema['_output'], request: Request) => Promise<TResult>;
}

/**
 * The search input as the controller sees it, before validation: `readInput` on the `search`
 * surface, `sort` split into one list, then the module's own overlay.
 *
 * Shared so the response cache can key on the very value the controller will validate — a key
 * built any other way could disagree with the controller about which question a request asks.
 * A JSON body's values are taken as sent (`readInput` decodes only string transports).
 *
 * @param request - the incoming request
 * @param extendInput - the module's overlay, if it has one — see {@link SearchControllerSpec}
 */
export const mergedSearchInput = (
    request: Request,
    extendInput?: SearchControllerSpec<ZodType, unknown>['extendInput']
): Record<string, unknown> => {
    /**
     * readInput: merges params/query/body into one object, per the `search` surface's
     * rules — see docs/understand/request-input.md. A body exists only on `POST …/search`: a GET's
     * is never parsed (`app/security.ts`), so `request.body` is `undefined` there. `id` is a batch filter (an array), so it
     * goes through `stringArrays`, not `ids` — `ids` collapses a repeated key to its first
     * entry, which is correct for `update`/`delete` (one row) but would silently turn
     * `?id=a&id=b` into `?id=a` here.
     * `sort` is a CSV in a query and an array in a body: `csvLists` splits only the query's, so a
     * body CSV is refused by the schema's enum instead of silently accepted.
     */
    const input = readInput(request, {
        surface: 'search',
        stringArrays: ['id'],
        csvLists: ['sort'],
        numbers: ['page', 'pageSize']
    });
    /**
     * extendInput: the module's own overlay — coercions or request-derived values a plain
     * field list can't express.
     */
    return extendInput ? { ...input, ...extendInput(input, request) } : input;
};

/**
 * Build a module's search controller.
 *
 * @param spec - the three things that differ per entity
 * @returns the express handler, named for the entity it searches
 */
export const createSearchController = <TSchema extends ZodType, TResult>({
    entity,
    schema,
    extendInput,
    runSearch
}: SearchControllerSpec<TSchema, TResult>) => {
    // The name printed in stack traces, the request log line and `docs/modules/` — e.g. `getProducts`.
    const operation = operationName('get', entity);

    return namedHandler(operation, (request: Request, response: Response) => {
        const merged = mergedSearchInput(request, extendInput);

        /**
         * parseBody: validates the merged input against the module's schema; 422s and returns
         * undefined on failure.
         */
        const parsed = parseBody(schema, merged, response);
        if (!parsed) return;

        // runSearch: the module's own search, given the validated input.
        return runSearch(parsed, request)
            .then((result) => {
                successResponse(response, result);
            })
            .catch(catchAs(response, operation)); // logs the failure under `operation`, then 500s
    });
};
