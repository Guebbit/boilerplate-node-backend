/**
 * @module
 * The caller's own live sessions, as `GET /account/sessions` publishes them, and the two ways the
 * rest of an account's session data leaves: the data export, and a hard erasure. The credential
 * never leaves here: a live refresh token or session id is as good as a password, so the family
 * id is the handle a client revokes by.
 */

import type { ClientSession } from 'mongoose';
import type { ExportSession, Session } from '@types';
import { sessionRepository, verificationTokenRepository } from '../repository';
import { presentExportSession } from '../presenter';
import { newestPerFamily } from '../session/listing';
import { activeStrategy, type SessionRequest } from '../session/strategy';
import { sessionCredentialOf } from '../session/session';

/**
 * The authenticated user's live sessions of the active mode.
 *
 * @param userId - the authenticated caller's own id; this endpoint reads no one else's sessions
 * @param request - the caller's own request, naming their session so it can be marked `current`. A
 *   caller authenticating some other way (a bare access token) has no session of their own, so
 *   every row is honestly `current: false`.
 * @returns the sessions, newest sign-in first
 */
export const sessionsList = (userId: string, request: SessionRequest): Promise<Session[]> => {
    return activeStrategy().list(userId, sessionCredentialOf(request));
};

/**
 * One of the authenticated user's live sessions of the active mode.
 *
 * @param userId - the authenticated caller's own id
 * @param sessionId - the session id `GET /account/sessions` gave out
 * @param request - the caller's own request, so the row can be marked `current`
 * @returns the session, or `undefined` for one that is not the caller's, is not live, or never was
 */
export const sessionGet = (
    userId: string,
    sessionId: string,
    request: SessionRequest
): Promise<Session | undefined> =>
    sessionsList(userId, request).then((rows) => rows.find((row) => row.id === sessionId));

/**
 * This caller's own live sessions for the data export: metadata only, never a credential.
 *
 * @param userId - the account being exported
 */
export const exportSessions = (userId: string): Promise<ExportSession[]> =>
    sessionRepository
        .listLive(userId, undefined, new Date())
        .then((rows) => newestPerFamily(rows).map((row) => presentExportSession(row)));

/**
 * Erase everything this module keeps to sign an account in or prove a link: its sessions and its
 * one-time tokens. Part of a hard account deletion, so both deletes join the erasure's transaction.
 *
 * @param userId - the erased account
 * @param session - the erasure's transaction
 */
export const eraseSessionsAndTokens = (userId: string, session: ClientSession): Promise<void> =>
    sessionRepository
        .removeAll(userId, session)
        .then(() => verificationTokenRepository.removeAll(userId, session));
