/**
 * @module
 * The email-change flow as a table, with no I/O: which event applies in which state, and where it
 * leaves the account. The state is derived from fields of the User document and the clock, never
 * stored, so the table is the one place that lists every edge.
 *
 * @see docs/modules/account.md#proving-an-address
 */

/** The three states the fields spell out between them. */
export const EMAIL_CHANGE_STATES = ['idle', 'pending', 'changed'] as const;

/**
 * Where an account stands in an email change.
 *
 * - `idle`:    no change pending, no previous address kept.
 * - `pending`: a new address waits for its proof link.
 * - `changed`: the swap happened and the undo link is live: the old address is kept, and no
 *   further change can be asked for.
 */
export type EmailChangeState = (typeof EMAIL_CHANGE_STATES)[number];

/** Everything that can happen to an account's email change. */
export const EMAIL_CHANGE_EVENTS = [
    'request',
    'resend',
    'confirm',
    'cancel',
    'undo',
    'lapse'
] as const;

/**
 * One thing that happens to an email change.
 *
 * - `request`: a new address is asked for (`POST /account/email-change`).
 * - `resend`:  the proof link is mailed again.
 * - `confirm`: the proof link is spent; the pending address becomes the address.
 * - `cancel`:  the owner drops the pending address (`DELETE /account/email-change`).
 * - `undo`:    the undo link is spent.
 * - `lapse`:   the undo window closes and the old address is forgotten.
 */
export type EmailChangeEvent = (typeof EMAIL_CHANGE_EVENTS)[number];

/** The fields the state is read from. */
export interface EmailChangeFields {
    /** The requested address not yet proven, if any. */
    pendingEmail?: string | null;

    /** The address held before the last confirmed change, if still kept. */
    previousEmail?: string | null;

    /** When the live undo link ends; absent for an address nobody proved. */
    emailUndoUntil?: Date | null;
}

/**
 * The state the fields spell out at `now`. A change waiting past its undo link has ended with it,
 * so nobody can confirm what can no longer be undone.
 *
 * @param fields - as loaded with the credentials
 * @param now - the moment the undo window is compared against
 */
export const emailChangeStateOf = (fields: EmailChangeFields, now: Date): EmailChangeState => {
    const until = fields.emailUndoUntil;
    if (fields.previousEmail && until && until > now) return 'changed';
    if (until && until <= now) return 'idle';
    return fields.pendingEmail ? 'pending' : 'idle';
};

/** The dates a change request from a proven address writes. */
export interface UndoWindow {
    /** When the new undo link ends. */
    emailUndoUntil: Date;

    /** When the first request of this unbroken run of links was made. */
    emailChangeRequestedAt: Date;
}

/**
 * The undo window a request opens. While an earlier link is live the run it began goes on, so
 * asking again cannot move its first date forward.
 *
 * @param fields - the dates as stored before this request
 * @param now - the request's moment
 * @param ttlMs - how long the new undo link lives
 */
export const undoWindow = (
    fields: Pick<EmailChangeFields, 'emailUndoUntil'> & { emailChangeRequestedAt?: Date | null },
    now: Date,
    ttlMs: number
): UndoWindow => {
    const running = fields.emailUndoUntil && fields.emailUndoUntil > now;
    return {
        emailUndoUntil: new Date(now.getTime() + ttlMs),
        emailChangeRequestedAt: (running ? fields.emailChangeRequestedAt : undefined) ?? now
    };
};

/**
 * Whether the account had no authenticator app before the change was asked for and has one now:
 * the one an email undo takes away, as possibly the thief's. `authenticatorEnabledAt` keeps its
 * date through a replacement, so an older app replaced since does not count.
 *
 * @param requestedAt - `emailChangeRequestedAt`, the first request of the run, not the latest
 * @param enabledAt - `authenticatorEnabledAt`, the date the account first armed an app
 */
export const authenticatorAddedSince = (
    requestedAt: Date | null | undefined,
    enabledAt: Date | null | undefined
): boolean => !!requestedAt && !!enabledAt && enabledAt >= requestedAt;

/**
 * Where each event leaves each state. A missing entry means the event does not apply there: the
 * caller answers with a no-op, never an error, since each one is safe to repeat.
 */
const TRANSITIONS: Readonly<
    Record<EmailChangeState, Readonly<Partial<Record<EmailChangeEvent, EmailChangeState>>>>
> = {
    idle: { request: 'pending' },
    pending: {
        request: 'pending',
        resend: 'pending',
        confirm: 'changed',
        cancel: 'idle',
        undo: 'idle'
    },
    changed: { undo: 'idle', lapse: 'idle' }
};

/**
 * The state an event leaves an account in, or `undefined` when the event does not apply there.
 * @param state - the state the account is in now
 * @param event - what happens to it
 */
export const emailChangeNext = (
    state: EmailChangeState,
    event: EmailChangeEvent
): EmailChangeState | undefined => TRANSITIONS[state][event];
