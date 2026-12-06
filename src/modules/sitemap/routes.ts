/**
 * @module
 * The sitemap route table. Public and unauthenticated: it publishes only addresses a stranger can
 * already open.
 */

import { Router } from 'express';
import { getSitemapIndex } from './controllers/get-sitemap-index';
import { getSitemapSource } from './controllers/get-sitemap-source';

/** Express router for the sitemap files. */
export const router = Router();

// GET /sitemap/index.xml
router.get('/index.xml', getSitemapIndex);

// GET /sitemap/<source>-1.xml (a module's source, e.g. notes-1.xml) — the controller refuses a source or a number the index never lists.
router.get('/:source-:page.xml', getSitemapSource);
