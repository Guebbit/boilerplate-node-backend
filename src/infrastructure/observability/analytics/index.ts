/**
 * @module
 * Product analytics — the port, and the registry of implementations behind it. Distinct from
 * metrics/tracing: this answers PRODUCT questions, not operational ones. Which implementation
 * answers is a deployment decision (`NODE_ANALYTICS_PROVIDER`); default `umami`, `posthog` for
 * identity-shaped funnels, `none` to collect nothing.
 *
 * @see docs/understand/analytics.md#choosing-a-provider
 */

import { getActiveSpanContext } from '@infrastructure/observability/span-context';
import { createProviderRegistry, requireProvider } from '@infrastructure/runtime/provider-registry';
import { defineProbe } from '@infrastructure/config/define';
import { analyticsConfig } from '@infrastructure/observability/config';
import type { CallerContext } from '@types';
import { umamiAnalyticsProvider } from './umami';
import { posthogAnalyticsProvider, resetPostHogClient } from './posthog';
import { noneAnalyticsProvider } from './none';

// ─── Event taxonomy ───────────────────────────────────────────────────────────

/**
 * Module name → that module's event names. Augmented per module (declaration merging), so this
 * stays empty here and `infrastructure` never imports from a module — see each module's `analytics.ts`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- a declaration-merging seam: each module augments this map with its own events
export interface AnalyticsEventMap {}

/**
 * Every name this build can emit — whatever the enabled modules declare.
 * Shared 1:1 with the frontend namespace: each event has exactly one emitter, enforced by
 * `tests/cross-cutting/analytics-events.test.ts`.
 */
export type AnalyticsEventName = AnalyticsEventMap[keyof AnalyticsEventMap];

// ─── Payload schema ───────────────────────────────────────────────────────────

/**
 * Core fields shared by every analytics event.
 * The last three are attribution: a server-side event has no browser behind it, so without the
 * caller's IP/user-agent forwarded on, everything collapses onto one "visitor". Optional because
 * a provider keyed on user id doesn't need them.
 */
export interface AnalyticsEvent {
    /** Authenticated user ID, or `anonymous`. PostHog's `distinct_id`; a property under Umami. */
    distinctId: string;
    /** Event name, from the declaring module's own catalogue. */
    event: AnalyticsEventName;
    /**
     * When the event happened, if that is not now. PostHog-only here: the Umami provider does not
     * send it, so Umami stamps ingest time and a replayed backfill event lands under the wrong date
     * there. Umami's `/api/send` does accept a `timestamp`, in seconds (checked against 3.5.0).
     */
    timestamp?: Date;
    /** OTel trace ID for cross-signal correlation. */
    traceId?: string;
    /** Any domain-specific context. */
    properties?: Record<string, unknown>;
    /** Address of the client that caused this event, for visitor attribution. */
    clientIp?: string;
    /** User-agent of that client. Umami DISCARDS an event that arrives without one — see `umami.ts`. */
    userAgent?: string;
    /** Host the request was addressed to, so events can be split per deployment. */
    hostname?: string;
}

/**
 * What {@link emitAnalyticsEvent} accepts: an event plus the caller's consent choice.
 * Consent is a gate input, never event data, so it lives here rather than on `AnalyticsEvent` —
 * `AnalyticsProvider.capture` takes the narrower type and structurally cannot receive it.
 */
export type AnalyticsEventInput = AnalyticsEvent & {
    /**
     * `false` never captures, whatever the setting; `undefined` (never asked) captures only where
     * consent is not required; see {@link emitAnalyticsEvent}. The key is required so a call site
     * that skips it is a compile error, not a silently dropped event.
     */
    analyticsConsent: boolean | undefined;
};

// ─── The port ────────────────────────────────────────────────────────────────

/** The closed set of implementations this build ships — matches `ObservabilityHealth`'s enum. */
export type AnalyticsProviderName = 'umami' | 'posthog' | 'none';

/** The seam an analytics backend plugs into. Three implementations ship; see the registry below. */
export interface AnalyticsProvider {
    /** Reported by `GET /observability/health` as `integrations.analytics`. */
    name: AnalyticsProviderName;

    /**
     * Record one event. Fire-and-forget by contract: analytics must never delay or fail a user
     * request, so this returns nothing and an implementation that fails does so quietly.
     */
    capture(event: AnalyticsEvent): void;

    /**
     * Whether this provider has what it needs to deliver an event.
     * `capture` is fire-and-forget, so an unconfigured provider warns once then discards silently —
     * the most common analytics failure, and invisible outside the provider. `none` always
     * answers `true`.
     */
    configured(): boolean;

    /**
     * Erase everything this provider holds about one account (GDPR Art. 17). Unlike `capture`
     * this is awaited and REJECTS on failure: the outbox relay retries a rejected erasure and parks
     * it `dead` for the operator, where a swallowed failure would be a silent breach. Resolves
     * without a call when the provider has nothing keyed to an account, or lacks the credentials
     * to delete it.
     *
     * @param distinctId - the account id that was sent as `distinctId`
     */
    forget(distinctId: string): Promise<void>;

    /**
     * Flush anything buffered and release the client.
     *
     * Called last in the shutdown chain (`runtime/server-lifecycle`). A provider that batches
     * loses its buffer on every deploy without this.
     */
    shutdown(): Promise<void>;
}

// ─── Registry ────────────────────────────────────────────────────────────────

/**
 * Every implementation this build knows. `none` is the spelling for "analytics off". A new
 * provider is one adapter file plus one entry here.
 */
const registry = createProviderRegistry<AnalyticsProvider>({
    umami: umamiAnalyticsProvider,
    posthog: posthogAnalyticsProvider,
    none: noneAnalyticsProvider
});

/** Memoised provider handle — see `resolveAnalyticsProvider`. */
let provider: AnalyticsProvider | undefined;

/**
 * The configured provider, memoised on first use. Lazy so tests can vary the env per case, and so
 * a typo'd `NODE_ANALYTICS_PROVIDER` throws loudly here rather than resolving to `undefined`
 * silently. Turning analytics off has its own spelling (`none`). Also probed once at boot
 * (`analyticsProviderProbe`, wired in `src/app/config.ts`), so the typo is refused before the first request rather than on
 * the first event emitted.
 *
 * @returns the implementation `NODE_ANALYTICS_PROVIDER` names (default `umami`)
 * @throws {Error} when the variable names an implementation this build does not have
 */
export const resolveAnalyticsProvider = (): AnalyticsProvider => {
    provider ??= requireProvider(
        registry,
        'NODE_ANALYTICS_PROVIDER',
        analyticsConfig().NODE_ANALYTICS_PROVIDER
    );
    return provider;
};

/** Test seam, like the mailer's `resetTransporter`. */
export const resetAnalyticsProvider = (): void => {
    provider = undefined;
    resetPostHogClient();
};

// ─── Emit helpers ────────────────────────────────────────────────────────────

/**
 * Build the fields every call site would otherwise repeat.
 * Typed as `Pick<...>` so it stays in lockstep with `AnalyticsEvent` — renaming a field there
 * breaks this signature at compile time instead of quietly producing a wrong shape.
 *
 * @param context - the caller context built once in the controller, see `callerContextOf`
 */
export const buildAnalyticsBase = (
    context: CallerContext
): Pick<
    AnalyticsEventInput,
    'distinctId' | 'traceId' | 'clientIp' | 'userAgent' | 'hostname' | 'analyticsConsent'
> => ({
    /**
     * CAVEAT: unauthenticated traffic all collapses onto the literal 'anonymous' id, so
     * pre-login events cannot be told apart per visitor *by this field*. Under Umami the
     * IP + user-agent hash below still separates them; under PostHog they do not separate.
     */
    distinctId: context.caller.id ?? 'anonymous',
    /**
     * Read from the ambient OTel context — no plumbing needed at the call site. Safe unlike a
     * "current request" accessor would be: OTel's context manager is built to survive exactly
     * the async hops a service-tier call adds, which is not true of an ad hoc ALS lookup.
     */
    traceId: getActiveSpanContext().traceId,
    clientIp: context.ip,
    userAgent: context.userAgent,
    hostname: context.host,
    /**
     * Carried through so `emitAnalyticsEvent` can gate on it without every call site of this
     * function changing.
     */
    analyticsConsent: context.analyticsConsent
});

/**
 * Send one product analytics event to the configured provider.
 *
 * Returns `void` (fire-and-forget): analytics must never delay or fail a user request, so there
 * is nothing to await and nothing to handle.
 *
 * The consent gate lives here, the one choke point every module's event already passes through.
 * An explicit `false` never captures, whatever the setting. `true` captures. `undefined` (never
 * asked) captures only where `NODE_ANALYTICS_REQUIRE_CONSENT` is off, so with the setting on it is
 * opt-in: an event carries `properties` like `order_id` and a `traceId` that join straight back to
 * the identified row, so there is no partial capture that is meaningfully less identifying than the
 * whole one. Aggregate counts without consent belong in a metric, not here.
 *
 * @param event - the event, plus the caller's consent from {@link buildAnalyticsBase}
 */
export const emitAnalyticsEvent = (event: AnalyticsEventInput): void => {
    const { analyticsConsent, ...capturable } = event;

    /**
     * Defaults `true`: Art. 25(2) says the PRIVATE setting is the default one, so a boilerplate
     * that shipped the permissive default would ship it into every project built on it. A
     * deployment with its own legal advice about server-side, non-cookie analytics can opt out.
     */
    const measured =
        analyticsConsent === true ||
        (analyticsConsent === undefined && !analyticsConfig().NODE_ANALYTICS_REQUIRE_CONSENT);
    if (!measured) return;

    resolveAnalyticsProvider().capture(capturable);
};

/**
 * Flush pending events and release the provider's client on server stop.
 * Resolves as a no-op when no provider was ever resolved — a process that emitted nothing has
 * nothing to flush, and resolving one here just to shut it down would turn a typo'd
 * `NODE_ANALYTICS_PROVIDER` into a crash on the way out.
 */
export const shutdownAnalytics = (): Promise<void> => {
    if (!provider) return Promise.resolve();
    return provider.shutdown().then(() => {
        /**
         * Clear the handle so a restarted app (or a test) builds a fresh client rather than
         * reusing a shut-down one, whose `capture()` calls would silently do nothing.
         */
        provider = undefined;
    });
};

/**
 * Boot probe for `NODE_ANALYTICS_PROVIDER`: a typo would otherwise throw on the first event. A
 * shape-less slice, because the resolver imports the config and the config therefore cannot
 * import the resolver.
 */
export const analyticsProviderProbe = defineProbe('analytics-provider', resolveAnalyticsProvider);
