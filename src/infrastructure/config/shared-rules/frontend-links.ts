/**
 * @module
 * The schema of `shared/rules/frontend-links.generated.yaml`: the frontend paths a mail links to (and a
 * sitemap, where the `sitemap` module is), the staff screens a work-notice mail points at, and the
 * public pages that take no id (`staticPages`).
 *
 * The file is assembled from a root file and one `frontend-links.yaml` per module, so which rows
 * exist depends on which modules do: the lists are open. The module that reads a row checks it
 * (`ownLinkRows` in `http/frontend-link.ts`).
 *
 * Relative imports only: see `src/infrastructure/config/shared-rules/load.ts`.
 */

import { z } from 'zod';

/** A non-empty path template. */
export const linkTemplate = z.string().min(1);

/** Shape of `shared/rules/frontend-links.generated.yaml`. */
export const frontendLinksSchema = z.strictObject({
    /** One path template per kind of link, under the frontend's `/<locale>/`. */
    links: z.record(z.string(), linkTemplate),
    /** Staff screens a work-notice mail links to, under the frontend's `/<locale>/`. */
    staffPages: z.record(z.string(), linkTemplate),
    /** Public pages that take no id. The empty string is the home page. */
    staticPages: z.array(z.string())
});
