/**
 * @module
 * The nightly `reap:previous-emails` sweep: forget the previous address of every account whose
 * undo window has ended. Expired sessions and one-time tokens need no sweep — each row carries its
 * own TTL date and the database deletes it.
 */

import { accountUserService } from '@modules/users/friends/account';

/**
 * End the `changed` state of every account whose undo window has closed: forget the previous
 * address it was kept for (the `lapse` edge in `../domain/email-change.ts`), and a change still
 * waiting from that window. Data minimisation — neither has a use once nothing can restore.
 *
 * @returns how many accounts were cleared
 */
export const reapLapsedPreviousEmails = (): Promise<number> =>
    accountUserService.clearLapsedPreviousEmail(new Date());
