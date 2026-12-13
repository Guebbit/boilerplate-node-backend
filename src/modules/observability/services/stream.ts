/**
 * @module
 * Live metrics over Server-Sent Events (SSE), not WebSockets: the data flows one way (server →
 * dashboard), it is plain HTTP so no protocol upgrade or extra dependency is needed, and
 * browsers reconnect automatically via the built-in `EventSource` client.
 *
 * @see docs/operate/frontend-observability.md#two-jobs-not-one
 */

import type { Response } from 'express';
import { logger } from '@infrastructure/adapters/logger';
import { openSseStream } from '@infrastructure/http/sse';
import {
    /**
     * Channel-name constants, shared with asyncapi.yaml so the event names a dashboard listens
     * for are contractual rather than ad hoc strings.
     */
    OBSERVABILITY_CHANNELS,
    type ObservabilityMetricsPayload,
    type ObservabilityChannel
} from '@types';
import { getHttpRequestCounters } from '../http-readback';
import { processSnapshot } from './process-snapshot';

/**
 * In-memory set of active SSE response objects — one entry per connected client. A `Set` so
 * `delete(response)` on disconnect is O(1) and a response can never be added twice. Per-process:
 * with several copies each tracks only its own clients.
 */
const sseClients = new Set<Response>();

/** How often the server pushes a metrics delta to all connected SSE clients. */
const UPDATE_INTERVAL_MS = 5000;

/**
 * Lightweight keep-alive ping to prevent proxies/load-balancers from closing idle SSE streams.
 * Reverse proxies commonly drop connections after 30-60s of silence, and the client cannot tell
 * an idle stream from a dead one; 15s stays comfortably under the usual thresholds.
 */
const HEARTBEAT_INTERVAL_MS = 15_000;

/**
 * Writes a single SSE frame (event + data) to the response stream. The wire format is strict:
 * `event:` names the channel, `data:` carries the payload, and the trailing `\n\n` marks the end
 * of a frame — omit it and the client buffers indefinitely. Payloads must be single-line, which
 * JSON guarantees.
 */
const writeEvent = (
    response: Response,
    event: ObservabilityChannel,
    payload: ObservabilityMetricsPayload
) => {
    response.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
};

/**
 * Builds a snapshot of current process/runtime metrics matching the asyncapi.yaml schema.
 * Merges Node.js memory stats with HTTP counters and realtime connection counts.
 */
export const buildObservabilityPayload = (): Promise<ObservabilityMetricsPayload> => {
    /**
     * Read synchronously before the async counter read, so all numbers in one frame describe
     * roughly the same instant. What each memory field means is documented where it is read.
     */
    const snapshot = processSnapshot();
    return getHttpRequestCounters().then((counters) => ({
        // ISO-8601 so the client can compute its own clock skew and staleness.
        timestamp: new Date().toISOString(),
        uptimeSeconds: snapshot.uptimeSeconds,
        /**
         * Bytes, the same four fields the two REST endpoints publish. The client differences
         * consecutive frames, which is why nothing here is rounded to megabytes.
         */
        memory: snapshot.memory,
        http: {
            /**
             * Cumulative since boot (see `getHttpRequestCounters`), so the *client* derives
             * rates by differencing consecutive frames.
             */
            totalRequests: counters.totalRequests,
            totalErrors: counters.totalErrors
        },
        realtime: {
            /**
             * Self-referential on purpose: a leak in `sseClients` (connections added but never
             * removed) shows up as a climbing number on the dashboard those connections feed.
             */
            sseClients: sseClients.size
        }
    }));
};

/**
 * One stream's metrics pusher. Fires-and-forgets a metrics event: a failed metrics read skips the
 * frame and is logged at `warn`; a `write()` on a socket the client already dropped is swallowed.
 * Neither may escape: an unhandled rejection inside an interval callback would take the process
 * with it.
 *
 * The warning is given once per stream until a read succeeds again, so a read outage does not log
 * every tick of every open stream.
 */
const metricsPusher = (response: Response) => {
    let readFailing = false;

    return (eventName: ObservabilityChannel) => {
        // `void` marks the floating promise as deliberate — the interval must not wait on it.
        void buildObservabilityPayload()
            .then(
                (payload) => {
                    readFailing = false;
                    writeEvent(response, eventName, payload);
                },
                (error: unknown) => {
                    if (readFailing) return;
                    readFailing = true;
                    // Stryker disable next-line all
                    logger.warn({
                        message: 'observability: metrics frame skipped, its read failed',
                        error
                    });
                }
            )
            // Only the write can land here: a socket the client already dropped, whose `close`
            // teardown is on its way.
            .catch(() => undefined);
    };
};

/**
 * Opens an SSE stream on the given response: sets headers, sends an immediate snapshot,
 * then schedules periodic updates and heartbeats, cleaning up all intervals on close.
 *
 * @param response - the response to hold open and stream frames into
 * @param userId - the caller, counted against the per-account stream cap
 * @param reverify - re-answers "does this caller still hold the permission that opened the
 *   stream", polled by `openSseStream`. Kept a plain callback, not a specific auth
 *   call, so this module stays agnostic of how a caller is authenticated — the route wires it to
 *   `kernel/middlewares/authorizations.ts#stillHoldsRuleViaCookie`.
 */
export const streamObservabilityMetrics = (
    response: Response,
    userId: string,
    reverify: () => Promise<boolean>
) => {
    const stream = openSseStream(response, userId, reverify);
    // A cap refused the open and already answered; nothing to register.
    if (!stream) return;

    sseClients.add(response);
    const pushMetrics = metricsPusher(response);
    /**
     * Send the first payload immediately so the client has data before the first interval fires.
     * Without it the dashboard would render empty for the first 5 seconds. A distinct
     * SNAPSHOT channel (vs UPDATED) lets the client treat it as an initial state.
     */
    pushMetrics(OBSERVABILITY_CHANNELS.METRICS_SNAPSHOT);

    // Periodic data push — the actual purpose of the stream.
    const updatesInterval = setInterval(() => {
        pushMetrics(OBSERVABILITY_CHANNELS.METRICS_UPDATED);
    }, UPDATE_INTERVAL_MS);

    /**
     * Keep-alive on a separate, slower timer. It carries a real payload rather than an SSE
     * comment, so the client can also use it as a liveness signal.
     */
    const heartbeatInterval = setInterval(() => {
        pushMetrics(OBSERVABILITY_CHANNELS.HEARTBEAT);
    }, HEARTBEAT_INTERVAL_MS);

    /**
     * Cleanup when the client disconnects or loses access, to avoid memory leaks and stale
     * intervals. Both are essential: uncleared intervals would keep writing to a dead socket
     * forever, and an un-deleted Set entry would pin the whole Response object in memory.
     */
    stream.onClose(() => {
        clearInterval(updatesInterval);
        clearInterval(heartbeatInterval);
        sseClients.delete(response);
    });
};
