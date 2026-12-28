/**
 * @module
 * The `users` end of the one relationship `account` has with it: every function `account` calls to
 * authenticate, register, verify, 2FA-protect, change and erase the User document.
 *
 * Why `account` is the friend:  it signs people in and owns the account lifecycle, and these
 *                               steps do NO checks of their own; they trust what `account` verified.
 * The shared reads:             `getById`, `findAuthenticatableById` and `toAccount` are the same
 *                               functions as the public `userService`'s, under a second name.
 * Spies:                        a test spies the object the code under test imports, this one.
 * Where it may be imported:     `account` only (lint); `account` may not import `userService`.
 *
 * @see docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel
 * @see docs/modules/users.md#the-doors-a-sibling-module-may-use
 */

import { presentAccount } from '../presenter';
import { hashPasswordSync, verifyPassword } from '../password-hash';
import { userAuditChanges } from '../services/audit-changes';
import { getById, findByEmail } from '../services/read';
import { enqueueIfPending } from '../services/image';
import {
    registerSelfService,
    registerFromOAuth,
    buildSignupDecoy,
    linkOAuthAccount,
    unlinkOAuthAccount
} from '../services/signup';
import {
    updateOwnProfile,
    softDeleteInactive,
    eraseInactive,
    scheduleOwnDeletion,
    restoreOwnAccount,
    eraseScheduledDeletion,
    eraseAgain,
    restoreDeletionState,
    findDueScheduledDeletions
} from '../services/own-account';
import {
    findAuthenticatableById,
    findByIdWithCredentials,
    findForLogin,
    findByOAuthIdentity,
    findByIdWithPendingEmail,
    emailOrPendingEmailTaken,
    emailTaken
} from '../services/lookups';
import {
    setPassword,
    markEmailVerified,
    applyEmailChange,
    restorePreviousEmail,
    cancelPendingEmail,
    setPendingEmail,
    markInactivityWarned,
    persistTwoFactorMethods,
    persistTwoFactorWrite,
    writeTwoFactorOutcome,
    adoptTwoFactorOutcome,
    setPendingAuthenticator,
    swapAuthenticator,
    armReauthCode,
    spendDeliveredCode,
    recordDeliveredMiss,
    reserveMfaAttempt,
    countFactorMiss,
    resetMfaAttempts,
    claimTotpStep,
    spendBackupCode,
    bumpSessionEpoch,
    touchLastActive,
    clearLapsedPreviousEmail,
    clearDeliveredCode,
    endUnverifiedClock
} from '../services/credentials';
import { reencryptTwoFactorSecrets } from '../services/reencrypt';
import { deleteJobsMentioning } from '@infrastructure/persistence/job-store';
import {
    findInactiveUnwarned,
    minimiseInactiveBefore,
    findWarnedStillInactive,
    findReaperSoftDeletedPastGrace
} from '../services/reaper';
import {
    forgetUnverifiedClocks,
    findUnverifiedWithoutClock,
    startUnverifiedClock,
    findUnverifiedReminderDue,
    claimUnverifiedReminder,
    findUnverifiedToLock,
    lockUnverified,
    findUnverifiedToErase,
    eraseUnverified,
    postponeUnverified
} from '../services/unverified';

/**
 * Everything `account` calls on the User document. Two separate objects with no spread: a spread
 * copies the functions at load, and `jest.spyOn` on one object would stop reaching the other.
 * @internal Friend-only to `account`: no check beneath these functions, and no barrel may publish them.
 */
export const accountUserService = {
    userAuditChanges,
    getById,
    findByEmail,
    enqueueIfPending,
    registerSelfService,
    registerFromOAuth,
    buildSignupDecoy,
    linkOAuthAccount,
    unlinkOAuthAccount,
    updateOwnProfile,
    softDeleteInactive,
    eraseInactive,
    scheduleOwnDeletion,
    restoreOwnAccount,
    eraseScheduledDeletion,
    eraseAgain,
    purgeHeldJobsOf: deleteJobsMentioning,
    restoreDeletionState,
    findDueScheduledDeletions,
    findAuthenticatableById,
    findByIdWithCredentials,
    findForLogin,
    findByOAuthIdentity,
    findByIdWithPendingEmail,
    emailOrPendingEmailTaken,
    emailTaken,
    setPassword,
    markEmailVerified,
    applyEmailChange,
    restorePreviousEmail,
    cancelPendingEmail,
    setPendingEmail,
    markInactivityWarned,
    persistTwoFactorMethods,
    persistTwoFactorWrite,
    writeTwoFactorOutcome,
    adoptTwoFactorOutcome,
    setPendingAuthenticator,
    swapAuthenticator,
    armReauthCode,
    spendDeliveredCode,
    recordDeliveredMiss,
    reserveMfaAttempt,
    countFactorMiss,
    resetMfaAttempts,
    claimTotpStep,
    spendBackupCode,
    bumpSessionEpoch,
    touchLastActive,
    clearLapsedPreviousEmail,
    clearDeliveredCode,
    reencryptTwoFactorSecrets,
    findInactiveUnwarned,
    minimiseInactiveBefore,
    findWarnedStillInactive,
    findReaperSoftDeletedPastGrace,
    forgetUnverifiedClocks,
    findUnverifiedWithoutClock,
    startUnverifiedClock,
    findUnverifiedReminderDue,
    claimUnverifiedReminder,
    findUnverifiedToLock,
    lockUnverified,
    findUnverifiedToErase,
    eraseUnverified,
    postponeUnverified,
    endUnverifiedClock,
    hashPasswordSync,
    verifyPassword,
    /** Not published on the barrel; the friend reaches the presenter through here. */
    toAccount: presentAccount
};
