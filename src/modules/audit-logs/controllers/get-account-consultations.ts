/**
 * @module
 * Controller for `GET /account/consultations`: the caller's own "who opened my data" list. Reads
 * the caller's id from the auth context (session or personal token) and takes none from the request, so nobody's list but the
 * caller's can be asked for.
 *
 * @see docs/modules/audit-logs.md#the-person-can-see-who-looked
 */

import { pageSchema, pageSizeSchema } from '@infrastructure/http/schemas';
import { ListAccountConsultationsQueryParams } from '@api/schemas.zod';
import { createListController } from '@infrastructure/surfaces/create-list-controller';
import { auditLogService } from '../service';

/** Handles `GET /account/consultations`: one page of when staff opened the caller's data. */
export const getAccountConsultations = createListController({
    entity: 'accountConsultations',
    // `page`/`pageSize` swapped for the infra pair so an absent one stays absent for `normalizePagination`.
    schema: ListAccountConsultationsQueryParams.extend({
        page: pageSchema,
        pageSize: pageSizeSchema
    }).partial(),
    // `isAuthOrOwnerToken` ran before this: the auth context is there.
    runList: (parsed, request) =>
        auditLogService.listConsultationsOf(request.authContext!.id, parsed)
});
