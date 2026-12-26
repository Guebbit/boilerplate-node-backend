/**
 * @module
 * Controllers for `GET /account/personal-tokens` (the caller's own) and `GET /personal-tokens`
 * (every person's, for staff).
 */

import { pageSchema, pageSizeSchema } from '@infrastructure/http/schemas';
import { ListPersonalTokensQueryParams, ListAllPersonalTokensQueryParams } from '@api/schemas.zod';
import { createListController } from '@infrastructure/surfaces/create-list-controller';
import { tenantCallerContextOf } from '@infrastructure/http/request';
import type { PersonalTokensResponse } from '@types';
import { personalTokensService } from '../services';

/** The own list's query: a page, a page size and `sort`, split on commas by `csvLists`. */
const ownSchema = ListPersonalTokensQueryParams.extend({
    page: pageSchema,
    pageSize: pageSizeSchema
}).partial();

/** The staff list's query: the own list's, plus `credential` and `owner`. */
const staffSchema = ListAllPersonalTokensQueryParams.extend({
    page: pageSchema,
    pageSize: pageSizeSchema
}).partial();

/**
 * GET /account/personal-tokens
 * The caller's own tokens, newest first unless `sort` says otherwise. Never a secret.
 */
export const listPersonalTokens = createListController({
    entity: 'personalTokens',
    schema: ownSchema,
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
    schema: staffSchema,
    input: { csvLists: ['sort'] },
    runList: (parsed, request): Promise<PersonalTokensResponse> =>
        personalTokensService.listAll(tenantCallerContextOf(request), parsed)
});
