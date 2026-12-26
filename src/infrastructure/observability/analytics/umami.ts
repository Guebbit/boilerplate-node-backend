/**
 * @module
 * Umami analytics provider — the default. Umami is the self-hosted analytics the compose stack
 * already starts for the paired frontend, and this puts the backend half of every shared funnel
 * into the same database: the browser posts to `/api/send` via its tracking script, and a server
 * posts the identical payload over HTTP — the whole integration, no server SDK needed.
 *
 * @see docs/understand/analytics.md#choosing-a-provider
 */

import { logger } from '@infrastructure/adapters/logger';
import type { AnalyticsEvent, AnalyticsProvider } from './index';
import { analyticsConfig } from '@infrastructure/observability/config';

/**
 * Stand-in user-agent for events with no browser behind them (webhooks, scheduled jobs, queue
 * consumers). Umami's collect endpoint silently DISCARDS, still answering `200`, an event whose
 * user-agent its bot check flags (verified against umami 3.5.0): `node`, `curl` and anything with
 * `api` or `server` in it. This is the shape Umami's own Node client sends, which passes; the
 * `Umami/` token is what clears the check, a bare `Mozilla/5.0` is flagged. The header is never
 * left off, so server-originated events stay visible instead of silently absent.
 */
const SERVER_USER_AGENT = `Mozilla/5.0 Umami/${process.version}`;

/**
 * Strip the port from a `Host` header.
 * Umami validates `hostname` as a bare host and 400s on anything carrying a port — and `Host`
 * carries one on every non-default port, so `localhost:3000` (the whole local-dev case) would
 * otherwise be rejected outright.
 */
const stripPort = (host: string): string => {
    const lastColon = host.lastIndexOf(':');
    if (lastColon === -1) return host;
    // Only a colon after the final `]` delimits a port on an IPv6 literal.
    if (host.startsWith('[') && lastColon < host.lastIndexOf(']')) return host;
    return host.slice(0, lastColon);
};

/**
 * Read the configuration each time rather than caching it, since the registry already memoises
 * the provider — caching here too would freeze the environment at whichever test resolved first.
 *
 * `NODE_UMAMI_INGEST_HOST` and `NODE_UMAMI_HOST` are two different addresses for one server:
 * `NODE_UMAMI_HOST` is the PUBLIC origin a browser loads the tracking script from, which is often
 * unreachable from inside the network (compose's `localhost:3080` means the API container
 * itself). This dials the ingest host, falling back to the public one for single-host setups.
 */
const readConfig = (): { host: string; websiteId: string } | undefined => {
    const config = analyticsConfig();
    const host = config.NODE_UMAMI_INGEST_HOST ?? config.NODE_UMAMI_HOST;
    const websiteId = config.NODE_UMAMI_WEBSITE_ID;

    if (!host || !websiteId) return undefined;

    /**
     * Trailing slash tolerated: `http://umami:3000/` and `http://umami:3000` must behave the same,
     * because one of them is what someone will paste in.
     */
    return { host: host.replace(/\/+$/, ''), websiteId };
};

/** Warn once, not per event: a misconfigured provider would otherwise fill the log with itself. */
let warnedAboutConfiguration = false;

/**
 * Flatten an event into the `data` map: the trace id becomes `trace_id`, so it is filterable in
 * Umami's event-data view. The account id (`distinctId`) is deliberately NOT sent: Umami keys
 * visitors on an IP + user-agent hash, cannot join on a user id, and keeps its events until they
 * are deleted by hand, so an id there would outlive the account. PostHog keeps `distinctId`.
 */
const buildEventData = (event: AnalyticsEvent): Record<string, unknown> => ({
    /**
     * Caller-supplied context first, so the field below cannot be overwritten by a property
     * that happens to share its name.
     */
    ...event.properties,
    ...(event.traceId ? { trace_id: event.traceId } : {})
});

/** How long one event may take to reach Umami before it is abandoned. */
const SEND_TIMEOUT_MS = 2000;

/** The Umami implementation of the analytics port — see `./index` for the contract. */
export const umamiAnalyticsProvider: AnalyticsProvider = {
    name: 'umami',

    /**
     * Both halves of `readConfig`, so health reports the same answer `capture` acts on — a host
     * without a website id is the misconfiguration this exists to surface.
     */
    configured(): boolean {
        return readConfig() !== undefined;
    },

    capture(event: AnalyticsEvent): void {
        const config = readConfig();

        if (!config) {
            if (!warnedAboutConfiguration) {
                warnedAboutConfiguration = true;
                // Stryker disable all
                logger.warn({
                    message:
                        'Analytics provider is `umami` but NODE_UMAMI_INGEST_HOST (or NODE_UMAMI_HOST) / NODE_UMAMI_WEBSITE_ID are unset — events are being discarded. Set both, or set NODE_ANALYTICS_PROVIDER=none.'
                });
                // Stryker restore all
            }
            return;
        }

        /**
         * The name as plain text: its type is the union the enabled modules declare, which is
         * empty (`never`) in a build with none.
         */
        const eventName: string = event.event;

        /**
         * Fire-and-forget POST to Umami's collect endpoint — not awaited, so this returns before
         * the network call resolves. A bot-flagged User-Agent makes Umami drop the event (see above);
         * X-Forwarded-For attributes it to the same visitor as the browser events around it.
         */
        fetch(`${config.host}/api/send`, {
            method: 'POST',
            /**
             * Bounded: a hung Umami would otherwise hold a socket for undici's 300s default, per
             * event, for as long as it stays hung.
             */
            signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
            // fetch: a redirect is an error, or the visitor's address would follow it to a host nobody chose.
            redirect: 'error',
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': event.userAgent ?? SERVER_USER_AGENT,
                ...(event.clientIp ? { 'X-Forwarded-For': event.clientIp } : {})
            },
            body: JSON.stringify({
                type: 'event',
                payload: {
                    website: config.websiteId,
                    /**
                     * hostname separates environments sharing one website id; url gives the
                     * event a row in the pages view instead of an empty one.
                     */
                    ...(event.hostname ? { hostname: stripPort(event.hostname) } : {}),
                    url: `/server/${eventName}`,
                    name: eventName,
                    // No timestamp sent: Umami stamps ingest time. Its `/api/send` would take one (in seconds).
                    data: buildEventData(event)
                }
            })
        })
            .then((response) => {
                /**
                 * A 400 here is the one misconfiguration Umami reports honestly (`Website not
                 * found`): the website id does not exist on that instance. Worth a log line, because every event after
                 * it will fail the same way.
                 */
                if (!response.ok)
                    // Stryker disable all
                    logger.warn({
                        message: 'Umami rejected an analytics event',
                        status: response.status,
                        event: event.event
                    });
                // Stryker restore all
            })
            .catch((error: unknown) => {
                /**
                 * Analytics is not worth an unhandled rejection. Debug rather than warn: a
                 * developer running the API without the analytics container up would otherwise
                 * get one warning per request.
                 */
                // Stryker disable next-line all
                logger.debug({ message: 'Umami event delivery failed', error });
            });
    },

    // Umami never receives the account id (see `buildEventData`), so no event is keyed to it.
    forget(): Promise<void> {
        return Promise.resolve();
    },

    /**
     * Nothing to flush: each event is its own request, launched as it happens. In-flight
     * requests are deliberately not awaited — the shutdown chain is on a clock, and an analytics
     * beacon is the last thing that should hold a deploy open.
     */
    shutdown(): Promise<void> {
        return Promise.resolve();
    }
};
