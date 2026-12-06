/**
 * @module
 * `GET /sitemap/{source}-{page}.xml` — one run of the pages one module lists.
 */

import type { Request, Response } from 'express';
import { SitemapStream } from 'sitemap';
import { catchAs } from '@infrastructure/http/controller';
import { rejectResponse } from '@infrastructure/http/response';
import { sitemapService } from '../service';
import { sendXml } from './send-xml';

/** A source name as `AppModule.sitemapSources` keys it: lowercase letters, so the address splits at its one hyphen. */
const SOURCE_NAME = /^[a-z]{1,32}$/;

/** A file number as the index writes it: a positive whole number, no sign or padding. */
const PAGE_NUMBER = /^[1-9]\d*$/;

/** GET /sitemap/:source-:page.xml — a file the index lists; any other name is a 404. */
export const getSitemapSource = (
    request: Request<{ source: string; page: string }>,
    response: Response
) => {
    const { source } = request.params;
    const page = Number(request.params.page);
    // A digit string too long for a safe integer would reach the database as a huge `skip`.
    if (
        !SOURCE_NAME.test(source) ||
        !PAGE_NUMBER.test(request.params.page) ||
        !Number.isSafeInteger(page)
    ) {
        rejectResponse(response, 404);
        return;
    }

    return sitemapService
        .listSource(source, page)
        .then((entries) => {
            if (!entries) {
                rejectResponse(response, 404);
                return;
            }
            sendXml(response, entries, new SitemapStream());
        })
        .catch(catchAs(response, 'getSitemapSource'));
};
