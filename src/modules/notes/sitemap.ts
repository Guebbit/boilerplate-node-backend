/**
 * @module
 * The notes a search engine may find: every published note, at its public page. A draft or an
 * archived note has no public page, so it is not listed.
 *
 * @see docs/modules/notes.md#the-sitemap
 */

import type { SitemapSource } from '@kernel/registry';
import { fillPath, linkTemplate, ownLinkRows } from '@infrastructure/http/frontend-link';
import { noteRepository } from './repository';

/** The public page's path template: this module's own row of `frontend-links.yaml`. */
const LINKS = ownLinkRows('links', { notePublished: linkTemplate });

/** The `notes` source: published notes, oldest id first, dated by `updatedAt`. */
export const notesSitemapSource: SitemapSource = {
    count: noteRepository.countPublished,
    page: (page, size) =>
        noteRepository.publishedPage((page - 1) * size, size).then((rows) =>
            rows.map(({ id, updatedAt }) => ({
                path: fillPath(LINKS.notePublished, { id }),
                lastmod: updatedAt
            }))
        )
};
