/**
 * @module
 * The two staff screens this module sends people to, from its `frontend-links.yaml`: one task, and
 * one account (a contact message's sender).
 */

import { linkTemplate, ownLinkRows } from '@infrastructure/http/frontend-link';

/** The checked rows: the module fails at boot if either is missing. */
export const STAFF_PAGES = ownLinkRows('staffPages', { task: linkTemplate, user: linkTemplate });
