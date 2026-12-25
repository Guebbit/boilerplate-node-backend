/**
 * @module
 * The part of a Server-Sent Events stream every stream shares: the headers, the fail-closed
 * permission recheck and the teardown. What each stream writes (frames, heartbeat) and what it
 * tracks (its connection registry) stay with the module that owns the stream.
 *
 * @see docs/understand/defences/real-time.md#opening-the-stream
 */

import { randomInt } from 'node:crypto';
import type { Response } from 'express';
import { sseConfig } from '@infrastructure/http/config';
import { rejectServiceUnavailable } from '@infrastructure/http/errors';
import { generateRateLimited, rejectResponse } from '@infrastructure/http/response';
import { isServerDraining } from '@infrastructure/runtime/readiness';

/**
 * How often an open stream re-proves its caller still holds the key that opened it. Revocation
 * lands on the next request everywhere else; a stream has no next request until this closes it.
 */
const REVERIFY_INTERVAL_MS = 30_000;

/**
 * What a refused per-account open tells the client to wait, seconds. The FE client backs off to
 * 30 s on its own; this is the same ceiling.
 */
const PER_USER_RETRY_AFTER_SECONDS = 30;

/**
 * The bottom of the reconnect delay, ms, a draining server hands its streams (`retry:` field).
 * The delay is random between this and {@link DRAIN_RETRY_MAX_MS}, so the streams of one stopped copy do not all come back in the same second.
 * https://html.spec.whatwg.org/multipage/server-sent-events.html#concept-event-stream-reconnection-time
 */
const DRAIN_RETRY_MIN_MS = 1000;

/** The top of the reconnect-delay range, exclusive; see {@link DRAIN_RETRY_MIN_MS}. */
const DRAIN_RETRY_MAX_MS = 5000;

/** What ends each open stream for a drain, so `endSseStreams` can reach every one. */
const drainers = new Set<() => void>();

/** User id to how many streams that user holds open in this process. */
const openPerUser = new Map<string, number>();

/** Streams open in this process, all users. */
let openTotal = 0;

/**
 * Take a slot for `userId`, or answer the refusal on `response`: 503 when the process is full
 * (the server's limit), 429 when this account holds its share.
 *
 * @returns whether a slot was taken
 */
const admit = (response: Response, userId: string): boolean => {
    const limits = sseConfig();
    if (openTotal >= limits.NODE_SSE_MAX_STREAMS) {
        rejectServiceUnavailable(response);
        return false;
    }
    const held = openPerUser.get(userId) ?? 0;
    if (held >= limits.NODE_SSE_MAX_STREAMS_PER_USER) {
        rejectResponse(response, 429, generateRateLimited(PER_USER_RETRY_AFTER_SECONDS).errors);
        return false;
    }
    openPerUser.set(userId, held + 1);
    openTotal += 1;
    return true;
};

/** Give back the slot `admit` took. */
const release = (userId: string): void => {
    const held = openPerUser.get(userId) ?? 0;
    if (held <= 1) openPerUser.delete(userId);
    else openPerUser.set(userId, held - 1);
    openTotal -= 1;
};

/**
 * An opened stream, as its owner sees it.
 */
export interface SseStream {
    /**
     * Register cleanup to run once, when the stream ends: client gone or access revoked.
     * @param cleanup - clears the owner's timers and removes the response from its registry
     */
    onClose: (cleanup: () => void) => void;

    /**
     * End this stream from the server's side, telling the client when to reconnect (the same
     * jittered `retry:` a drain gives). For an owner whose source of frames is gone and cannot say
     * what was missed: the client reconnects and re-reads.
     */
    end: () => void;
}

/**
 * Open an SSE stream: headers, flush, and a recheck that ends the stream when access is lost.
 *
 * @param response - the response to hold open
 * @param userId - whose stream it is, for the per-account cap
 * @param reverify - re-answers "does this caller still hold the key that opened the stream". A
 *   plain callback so this file stays agnostic of how a caller is authenticated. A rejection
 *   counts as "no": an error is not "still allowed".
 * @returns the handle to register cleanup on, or `undefined` when a cap refused the open: the
 *   429/503 is already sent, and the caller must return without registering anything
 */
export const openSseStream = (
    response: Response,
    userId: string,
    reverify: () => Promise<boolean>
): SseStream | undefined => {
    if (!admit(response, userId)) return undefined;
    response.status(200);
    // The MIME type that makes this an SSE stream for the browser's `EventSource`. An event stream
    // is always UTF-8 (HTML spec); the browser checks only the type.
    response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    /**
     * no-store:     one caller's live data, cookie-authenticated, which RFC 9111 §3.5 does not
     *               protect; the browser's own `EventSource` asks for `no-store` as well.
     * no-transform: stops a proxy rewriting (gzipping) the body. It does NOT stop buffering: that is
     *               what `X-Accel-Buffering` below is for.
     */
    response.setHeader('Cache-Control', 'no-store, no-transform');
    // A draining server never offers keep-alive: the stream ends at the drain and the socket goes with it.
    if (!isServerDraining()) response.setHeader('Connection', 'keep-alive');
    // nginx buffers a response by default, which would hold every frame back; this header turns it off for this response.
    response.setHeader('X-Accel-Buffering', 'no');
    // Send the headers now, before any body, so the client sees the stream open.
    response.flushHeaders();

    const cleanups: (() => void)[] = [];
    let closed = false;

    // Idempotent, so the slot is freed once: a revoked stream ends itself, and its `close` event then fires teardown again.
    const teardown = () => {
        if (closed) return;
        closed = true;
        release(userId);
        drainers.delete(endForDrain);
        clearInterval(reverifyTimer);
        for (const cleanup of cleanups) cleanup();
    };

    // Ends the stream from our side. A rejected re-check also lands here: it counts as "no longer allowed".
    const endStream = () => {
        response.end();
        teardown();
    };

    // Tells the client when to reconnect (to another copy, behind a load balancer), then ends.
    const endForDrain = () => {
        response.write(`retry: ${String(randomInt(DRAIN_RETRY_MIN_MS, DRAIN_RETRY_MAX_MS))}\n\n`);
        endStream();
    };
    drainers.add(endForDrain);

    const reverifyTimer = setInterval(() => {
        reverify()
            .then((allowed) => {
                if (!allowed) endStream();
            })
            .catch(endStream);
    }, REVERIFY_INTERVAL_MS);

    // 'close' fires on any disconnect — tab closed, navigation, network drop, proxy timeout.
    response.on('close', teardown);

    return {
        onClose: (cleanup) => {
            cleanups.push(cleanup);
        },
        end: endForDrain
    };
};

/**
 * End every stream open in this process, each with a jittered `retry:` so its client reconnects
 * elsewhere. A stream never ends on its own, and `server.close()` waits for it; called once the
 * shutdown delay is over, so a client reconnects to a copy that is still taking traffic.
 */
export const endSseStreams = (): void => {
    // Each drain removes itself from the set; a Set iteration is defined for deleting the entry it is on.
    for (const drain of drainers) drain();
};
