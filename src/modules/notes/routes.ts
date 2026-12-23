/**
 * @module
 * In any module: the route table. Public routes sit ABOVE one
 * `router.use(getAuth, isAuthOrCredential)` and everything below it is signed-in (a session, an
 * api-key or a personal token), so which half a route is in is decided by where it is typed.
 * Each mount states the one key its own action needs. Here: one open read, then the caller's
 * own notes (or everyone's, for a key that says so).
 *
 * @see docs/understand/request-flow.md#what-each-layer-does
 */

import { Router } from 'express';
import { getAuth, isAuthOrCredential, requirePermission } from '@kernel/middlewares/authorizations';
import { previewDraftLanguage } from '@kernel/middlewares/locale-preview';
import { noStore, privateNoCache } from '@infrastructure/http/middlewares/cache';
import { uploadLimiter } from '@infrastructure/http/middlewares/rate-limit';
import { idempotencyKey } from '@infrastructure/http/middlewares/idempotency';
import { upload } from '@infrastructure/http/middlewares/upload';
import { getNote } from './controllers/get-note';
import { getNotes } from './controllers/get-notes';
import { postNote } from './controllers/post-note';
import { postNoteArchive, postNotePublish, postNoteUnarchive } from './controllers/post-note-event';
import { replaceNote, updateNote } from './controllers/update-note';
import { deleteNote } from './controllers/delete-note';
import { putNoteCover } from './controllers/put-note-cover';
import { createNoteLimiter } from './rate-limits';

/** Express router for the note endpoints. */
export const router = Router();

/**
 * OPEN READ: a published note is anyone's, a draft its owner's. `getAuth` alone, no `isAuth`:
 * the caller is resolved if there is one and the service scopes the answer. Mounted above the
 * guard below rather than carrying an exemption.
 * `privateNoCache`: the answer varies by caller and by `Accept-Language`, and revalidation stops
 * an archived note being served.
 * `previewDraftLanguage` lets staff read the title in a draft language, uncached (all three reads).
 */
router.get('/:id', getAuth, previewDraftLanguage, privateNoCache, getNote);

/**
 * Everything below is signed-in, and POSITIONAL: the guard covers routes under it, not above.
 * `isAuthOrCredential`: an API key acts as itself, so the own-rows rules narrow it to the notes it
 * owns, the same way they narrow a session to its own. A personal token acts as its owner, so they
 * narrow it to its owner's notes, within the rules the token holds.
 */
router.use(getAuth, isAuthOrCredential);

/**
 * `search` is declared before `/:id` so the word cannot be read as an id. A POST answer is never
 * cached (`noStore`); the GET may be kept by the browser alone, since the answer depends on who asks.
 */
router.post('/search', requirePermission('read', 'Note'), previewDraftLanguage, noStore, getNotes);

// GET /notes — the caller's own notes, filtered by the query string.
router.get('/', requirePermission('read', 'Note'), previewDraftLanguage, privateNoCache, getNotes);

/**
 * `createNoteLimiter` first: a spent budget should not cost a database write, and the ledger
 * records any JSON answer, so a 429 placed behind `idempotencyKey` would be replayed as the result.
 */
router.post('/', requirePermission('create', 'Note'), createNoteLimiter, idempotencyKey, postNote);

// PUT /notes/:id — replace the whole note.
router.put('/:id', requirePermission('update', 'Note'), replaceNote);

// PATCH /notes/:id — change the fields sent.
router.patch('/:id', requirePermission('update', 'Note'), updateNote);

/**
 * POST /notes/:id/publish|archive|unarchive — one door per lifecycle event. No `If-Match`: the
 * write is conditional on the status read, so of two racing moves exactly one lands. All three
 * need `update`; the paths cannot collide with `/:id/cover`.
 */
router.post('/:id/publish', requirePermission('update', 'Note'), postNotePublish);
router.post('/:id/archive', requirePermission('update', 'Note'), postNoteArchive);
router.post('/:id/unarchive', requirePermission('update', 'Note'), postNoteUnarchive);

// DELETE /notes/:id — remove the note.
router.delete('/:id', requirePermission('delete', 'Note'), deleteNote);

/**
 * The cover upload. `uploadLimiter` and `upload.image()` run before the controller; the
 * limiter first, so a refused request never writes a file.
 */
router.put(
    '/:id/cover',
    requirePermission('update', 'Note'),
    uploadLimiter,
    upload.image(),
    putNoteCover
);
