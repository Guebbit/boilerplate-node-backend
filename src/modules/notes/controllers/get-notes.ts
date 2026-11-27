/**
 * @module
 * In any module: a controller is thin wiring — decode the request, call the service, shape the
 * answer.
 * Here: `GET /notes` and `POST /notes/search`, one search in its query and DTO spellings,
 * built on the shared search-controller factory.
 *
 * @see docs/understand/request-flow.md#what-each-layer-does
 */

import { SearchNotesBody } from '@api/schemas.zod';
import { pageSchema, pageSizeSchema } from '@infrastructure/http/schemas';
import { callerContextOf } from '@infrastructure/http/request';
import { createSearchController } from '@infrastructure/surfaces/create-search-controller';
import { noteService } from '../services';

/**
 * The generated body schema, with `page`/`pageSize` coerced from strings: the GET form carries
 * them as query text, not as JSON numbers.
 */
const searchNotesQuerySchema = SearchNotesBody.extend({
    page: pageSchema,
    pageSize: pageSizeSchema
});

/** GET /notes and POST /notes/search — the caller's own notes, or everyone's with `display:Note`. */
export const getNotes = createSearchController({
    entity: 'notes',
    schema: searchNotesQuerySchema,
    runSearch: (parsed, request) => noteService.search(parsed, callerContextOf(request))
});
