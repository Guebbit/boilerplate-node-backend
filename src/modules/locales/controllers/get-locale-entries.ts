/**
 * @module
 * `GET /locales/:locale/entries` and `GET /locales/:locale/apps/:app/entries` controllers — thin HTTP adapter over `localeService.searchEntries`.
 */

import { z } from 'zod';
import type { Request, Response } from 'express';
import type { LocaleEntriesResponse, LocaleEntry } from '@types';
import { readInput } from '@infrastructure/http/request';
import { blankToUndefined, pageSchema, pageSizeSchema } from '@infrastructure/http/schemas';
import { ListAppLocaleEntriesQueryParams, ListLocaleEntriesQueryParams } from '@api/schemas.zod';
import { successResponse } from '@infrastructure/http/response';
import { setEtag } from '@infrastructure/http/preconditions';
import { requireId } from '@infrastructure/http/ids';
import { localeService } from '../services';
import { presentLocaleEntry } from '../presenters';
import { catchAs, parseBody, refused } from '@infrastructure/http/controller';

/**
 * Relaxes a generated list query schema the way every list controller does: `page`/`pageSize`
 * swapped for the shared infra pair (numbers only: `readInput` decodes the query), and `text` blank-to-undefined so `?text=` reads as "no
 * filter" rather than tripping the generated `.min(1)`. Both list routes take the same three
 * filters, so one builder serves both.
 *
 * @param generated - the operation's generated query schema
 * @returns the relaxed schema
 */
const relaxedQuery = (
    generated: typeof ListLocaleEntriesQueryParams | typeof ListAppLocaleEntriesQueryParams
) =>
    generated
        .extend({
            page: pageSchema,
            pageSize: pageSizeSchema,
            text: z.preprocess(blankToUndefined, generated.shape.text)
        })
        .partial();

/** The all-apps list's query; a stale `?app=` is a 422, since the schema is strict. */
const listLocaleEntriesQuerySchema = relaxedQuery(ListLocaleEntriesQueryParams);

/** The one-app list's query; the app comes from the path. */
const listAppLocaleEntriesQuerySchema = relaxedQuery(ListAppLocaleEntriesQueryParams);

/**
 * Lists one language's rows, optionally narrowed to an app — the one reader both routes share.
 *
 * @param request - the request; its query carries the filters
 * @param response - the express response
 * @param schema - the route's own query schema
 * @param app - the app the path names, when it names one
 */
const listEntries = (
    request: Request<{ locale: string }, unknown, unknown, Record<string, string>>,
    response: Response,
    schema: typeof listLocaleEntriesQuerySchema,
    app?: string
) => {
    /**
     * Query params only — a GET has no body to carry a search payload.
     * See docs/understand/request-input.md.
     */
    const parsed = parseBody(
        schema,
        readInput(request, { surface: 'list', numbers: ['page', 'pageSize'] }),
        response
    );
    if (!parsed) return Promise.resolve();

    return localeService
        .searchEntries(request.params.locale, app === undefined ? parsed : { ...parsed, app })
        .then((result) => {
            if (refused(response, result)) return;
            /**
             * `search()`'s `TWire` is `LocaleEntry` itself, so `result.data.items` is already the
             * wire shape this response needs — no cast.
             * The language's `revision` is the tag's version, so the tag of either list is what an
             * import's `If-Match` compares (see `services/entries.ts#searchEntries`).
             */
            setEtag(response, result.data);
            return successResponse<LocaleEntriesResponse>(response, result.data);
        })
        .catch(catchAs(response, 'getLocaleEntries'));
};

/**
 * GET /locales/:locale/entries (admin)
 * Flat, paginated rows for one language's dictionary — every app's. What a translation screen
 * edits. The nested tree a client consumes is served separately by GET /locales/:locale/messages.
 * Deliberately not cached: this is the screen a translator is actively typing into.
 */
export const getLocaleEntries = (
    request: Request<{ locale: string }, unknown, unknown, Record<string, string>>,
    response: Response
) => listEntries(request, response, listLocaleEntriesQuerySchema);

/**
 * GET /locales/:locale/apps/:app/entries (admin)
 * One app's slice of the language, at the address the writes target, so a PUT there replaces
 * exactly what this lists.
 */
export const getAppLocaleEntries = (
    request: Request<{ locale: string; app: string }, unknown, unknown, Record<string, string>>,
    response: Response
) => listEntries(request, response, listAppLocaleEntriesQuerySchema, request.params.app);

/**
 * GET /locales/:locale/apps/:app/entries/:entryId (admin)
 * One entry, at the address the single-entry writes target. An entry of another app or language,
 * an unknown id and a malformed one all answer the same 404.
 */
export const getLocaleEntry = (
    request: Request<{ locale: string; app: string; entryId: string }>,
    response: Response
) => {
    const entryId = requireId(request, response, {
        notFound: 'locales.error-entry-not-found',
        name: 'entryId'
    });
    if (!entryId) return Promise.resolve();

    return localeService
        .getEntry(request.params.locale, request.params.app, entryId)
        .then((result) => {
            if (refused(response, result)) return;
            const entry = presentLocaleEntry(result.data);
            setEtag(response, entry);
            successResponse<LocaleEntry>(response, entry);
        })
        .catch(catchAs(response, 'getLocaleEntry'));
};
