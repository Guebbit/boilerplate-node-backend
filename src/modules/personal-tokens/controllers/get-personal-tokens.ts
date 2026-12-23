/**
 * @module
 * Controllers for `GET /account/personal-tokens` (the caller's own) and `GET /personal-tokens`
 * (every person's, for staff).
 */

import { pageSchema, pageSizeSchema } from '@infrastructure/http/schemas';
import { ListPersonalTokensQueryParams } from '@api/schemas.zod';
import { createListController } from '@infrastructure/surfaces/create-list-controller';
import { tenantCallerContextOf } from '@infrastructure/http/request';
import type { PersonalTokensResponse } from '@types';
import { personalTokensService } from '../services';

/** The query both lists accept: a page, a page size and `sort`, split on commas by `csvLists`. */
const schema = ListPersonalTokensQueryParams.extend({
    page: pageSchema,
    pageSize: pageSizeSchema
}).partial();

/**
 * GET /account/personal-tokens
 * The caller's own tokens, newest first unless `sort` says otherwise. Never a secret.
 */
export const listPersonalTokens = createListController({
    entity: 'personalTokens',
    schema,
    input: { csvLists: ['sort'] },
    runList: (parsed, request): Promise<PersonalTokensResponse> =>
        personalTokensService.listOwn(tenantCallerContextOf(request), parsed)
});

/**
 * GET /personal-tokens
 * Every person's tokens with the owner's name, for staff. Never a secret.
 */
export const listAllPersonalTokens = createListController({
    entity: 'personalTokens',
    schema,
    input: { csvLists: ['sort'] },
    runList: (parsed, request): Promise<PersonalTokensResponse> =>
        personalTokensService.listAll(tenantCallerContextOf(request), parsed)
});
