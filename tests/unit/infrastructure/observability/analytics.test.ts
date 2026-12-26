/**
 * `src/infrastructure/observability/analytics/` — the provider port and its three implementations.
 *
 * Twenty-one controllers emit through this module and none of them can tell whether the event
 * arrived, because the contract is fire-and-forget by design. That makes every failure here
 * silent by construction, and it is why the cases below assert on the wire payload rather than on
 * a return value: what a provider *sends* is the only observable it has.
 *
 * The Umami cases in particular encode a behaviour discovered against a live umami 3.5.0 and
 * invisible from its API: an event whose `User-Agent` its bot check flags is discarded, and the
 * response is still `200`. Nothing about that is guessable from the code, so it is pinned here.
 */
import {
    resolveAnalyticsProvider,
    resetAnalyticsProvider,
    emitAnalyticsEvent,
    buildAnalyticsBase,
    shutdownAnalytics,
    type AnalyticsEvent,
    type AnalyticsEventInput
} from '@infrastructure/observability/analytics';
/**
 * A real name rather than a string literal: the transport is what is under test here, but the
 * event it carries should still be one the app can actually emit.
 */
import { accountAnalyticsEvents } from '@modules/account/analytics';
import { notesAnalyticsEvents } from '@modules/notes/analytics';
import { callerAs, strangerCaller } from '../../../support/callers';
import { setEnvironment } from '@tests/environment';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DEFAULT_BODY_CAP_BYTES } from '@infrastructure/http/read-capped-body';

// ─── Mocks ────────────────────────────────────────────────────────────────────

/** Stands in for the provider's capture call. */
const mockCapture = jest.fn();

/** Stands in for the provider's shutdown. */
const mockShutdown = jest.fn().mockResolvedValue(void 0);

jest.mock('posthog-node', () => ({
    PostHog: jest.fn().mockImplementation(() => ({
        capture: mockCapture,
        shutdown: mockShutdown
    }))
}));

/** Stands in for the logger's warn. */
const mockLoggerWarn = jest.fn();

/** Stands in for the logger's debug. */
const mockLoggerDebug = jest.fn();

jest.mock('@infrastructure/adapters/logger', () => ({
    logger: {
        warn: (...args: unknown[]) => mockLoggerWarn(...args),
        debug: (...args: unknown[]) => mockLoggerDebug(...args),
        info: jest.fn(),
        error: jest.fn()
    }
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports -- the mocked class is reached through jest's module registry, not an import
const { PostHog: mockedPostHog } = require('posthog-node') as {
    PostHog: jest.MockedClass<new (...args: unknown[]) => unknown>;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** The runtime's own `fetch`, taken before the file's `beforeEach` replaces it. */
const realFetch = fetch;

/** Umami settings that make the provider send rather than warn. */
const configureUmami = () => {
    setEnvironment({ NODE_ANALYTICS_PROVIDER: 'umami' });
    setEnvironment({ NODE_UMAMI_INGEST_HOST: 'http://umami:3000' });
    setEnvironment({ NODE_UMAMI_WEBSITE_ID: 'site-uuid' });
};

/** Sets the variables that select and configure the PostHog provider. */
const configurePostHog = () => {
    setEnvironment({ NODE_ANALYTICS_PROVIDER: 'posthog' });
    setEnvironment({ NODE_POSTHOG_API_KEY: 'phc_test_key' });
    setEnvironment({ NODE_POSTHOG_HOST: 'https://app.posthog.com' });
};

/** Removes every analytics variable, so a case starts from none. */
const clearAnalyticsEnvironment = () => {
    setEnvironment({ NODE_ANALYTICS_PROVIDER: undefined });
    setEnvironment({ NODE_UMAMI_INGEST_HOST: undefined });
    setEnvironment({ NODE_UMAMI_HOST: undefined });
    setEnvironment({ NODE_UMAMI_WEBSITE_ID: undefined });
    setEnvironment({ NODE_POSTHOG_API_KEY: undefined });
    setEnvironment({ NODE_POSTHOG_HOST: undefined });
    /**
     * Set, not deleted: the real default is `true`, and every case in this file except the
     * "consent gate" describe block below is testing what a provider DOES with an event once
     * `emitAnalyticsEvent` has decided to capture it in full — not the gate itself.
     */
    setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'false' });
};

/**
 * Let the fire-and-forget `fetch` chain settle.
 *
 * `capture()` returns before its request does — deliberately — so an assertion made on the same
 * tick would run before the provider's own `.then` had a chance to.
 */
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** The single `fetch` call the Umami provider made, decoded. */
const sentRequest = (): { url: string; headers: Record<string, string>; body: JsonPayload } => {
    const [url, init] = (fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    return {
        url,
        headers: init.headers as Record<string, string>,
        body: JSON.parse(init.body as string) as JsonPayload
    };
};

/** The JSON body the provider is sent. */
interface JsonPayload {
    /** The provider's event type (`event`). */
    type: string;
    /** The event itself. */
    payload: {
        website: string;
        hostname?: string;
        url: string;
        name: string;
        data: Record<string, unknown>;
    };
}

beforeEach(() => {
    resetAnalyticsProvider();
    clearAnalyticsEnvironment();
    jest.clearAllMocks();
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200 });
});

// ─── Provider selection ───────────────────────────────────────────────────────

describe('resolveAnalyticsProvider', () => {
    it('defaults to umami — the backend the compose stack already starts', () => {
        expect(resolveAnalyticsProvider().name).toBe('umami');
    });

    it.each([
        ['umami', 'umami'],
        ['posthog', 'posthog'],
        ['none', 'none']
    ])('selects %s when NODE_ANALYTICS_PROVIDER names it', (configured, expected) => {
        setEnvironment({ NODE_ANALYTICS_PROVIDER: configured });

        expect(resolveAnalyticsProvider().name).toBe(expected);
    });

    it('memoises, so the environment cannot change under a running process', () => {
        expect(resolveAnalyticsProvider().name).toBe('umami');
        setEnvironment({ NODE_ANALYTICS_PROVIDER: 'none' });

        expect(resolveAnalyticsProvider().name).toBe('umami');
    });

    it('re-reads the environment after a reset', () => {
        resolveAnalyticsProvider();
        setEnvironment({ NODE_ANALYTICS_PROVIDER: 'none' });
        resetAnalyticsProvider();

        expect(resolveAnalyticsProvider().name).toBe('none');
    });

    it('refuses an unknown provider name, naming the variable and the allowed set', () => {
        setEnvironment({ NODE_ANALYTICS_PROVIDER: 'umamii' });

        expect(() => resolveAnalyticsProvider()).toThrow(
            'Unknown NODE_ANALYTICS_PROVIDER: "umamii". Allowed: umami, posthog, none.'
        );
    });
});

// ─── Umami provider ───────────────────────────────────────────────────────────

describe('the umami provider', () => {
    it('posts the event to the ingest host', () => {
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED
        });

        expect(sentRequest().url).toBe('http://umami:3000/api/send');
    });

    it('bounds the request, so a hung Umami cannot hold a socket for minutes per event', () => {
        configureUmami();
        /**
         * Jest's fake timers do not fire `AbortSignal.timeout` (probed on Jest 30 / Node 24), so
         * the bound is read off the call. Pass-through spy: the real signal still reaches fetch.
         */
        const timeoutSpy = jest.spyOn(AbortSignal, 'timeout');
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED
        });

        const [, init] = (fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
        expect(timeoutSpy).toHaveBeenCalledTimes(1);
        const [ms] = timeoutSpy.mock.calls[0] ?? [0];
        expect(ms).toBeGreaterThan(0);
        expect(ms).toBeLessThan(60_000);
        expect(init.signal).toBe(timeoutSpy.mock.results[0]?.value);
        timeoutSpy.mockRestore();
    });

    it('tolerates a trailing slash on the host, because someone will paste one', () => {
        configureUmami();
        setEnvironment({ NODE_UMAMI_INGEST_HOST: 'http://umami:3000/' });
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED
        });

        expect(sentRequest().url).toBe('http://umami:3000/api/send');
    });

    it('falls back to the public host when no ingest host is set', () => {
        /**
         * Correct only where the API and the browser reach Umami at the same address, which is
         * why it is a fallback rather than the setting.
         */
        setEnvironment({ NODE_ANALYTICS_PROVIDER: 'umami' });
        setEnvironment({ NODE_UMAMI_HOST: 'https://analytics.example.com' });
        setEnvironment({ NODE_UMAMI_WEBSITE_ID: 'site-uuid' });
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED
        });

        expect(sentRequest().url).toBe('https://analytics.example.com/api/send');
    });

    it('sends the website id and the event name', () => {
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_SIGNED_UP
        });

        const { body } = sentRequest();
        expect(body.type).toBe('event');
        expect(body.payload.website).toBe('site-uuid');
        expect(body.payload.name).toBe('user_signed_up');
    });

    it('ALWAYS sends a User-Agent Umami does not flag as a bot, because it discards those and still says 200', () => {
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.ACCOUNT_RESTORED
        });

        expect(sentRequest().headers['User-Agent']).toBe(`Mozilla/5.0 Umami/${process.version}`);
    });

    it("forwards the caller's user-agent so the event attributes to their visitor", () => {
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.ACCOUNT_RESTORED,
            userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0'
        });

        expect(sentRequest().headers['User-Agent']).toBe(
            'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0'
        );
    });

    it("forwards the caller's address, which is half of Umami's visitor hash", () => {
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.ACCOUNT_RESTORED,
            clientIp: '203.0.113.9'
        });

        expect(sentRequest().headers['X-Forwarded-For']).toBe('203.0.113.9');
    });

    it('omits X-Forwarded-For entirely when there is no client address', () => {
        // Sending the header empty would have Umami hash an empty address as if it were one.
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.ACCOUNT_RESTORED
        });

        expect('X-Forwarded-For' in sentRequest().headers).toBe(false);
    });

    it('never sends the account id: Umami cannot join on it and keeps events past account deletion', () => {
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'user-42',
            event: accountAnalyticsEvents.USER_LOGGED_OUT
        });

        expect(JSON.stringify(sentRequest().body)).not.toContain('user-42');
        expect('user_id' in sentRequest().body.payload.data).toBe(false);
    });

    it('carries the trace id, and omits the key entirely when untraced', () => {
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_LOGGED_OUT,
            traceId: 'abc123'
        });
        expect(sentRequest().body.payload.data.trace_id).toBe('abc123');

        jest.clearAllMocks();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_LOGGED_OUT
        });
        expect('trace_id' in sentRequest().body.payload.data).toBe(false);
    });

    it('keeps caller properties, and does not let one of them overwrite trace_id', () => {
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'real-user',
            event: accountAnalyticsEvents.USER_SIGNED_UP,
            properties: { product_id: 'prod-7', trace_id: 'spoofed' },
            traceId: 'real-trace'
        });

        const { data } = sentRequest().body.payload;
        expect(data.product_id).toBe('prod-7');
        expect(data.trace_id).toBe('real-trace');
    });

    it('strips the port from the hostname, which Umami rejects with a 400', () => {
        /**
         * `Host` carries a port on every non-default port, so `localhost:3000` — the entire
         * local development case — would be refused outright by Umami without this stripped.
         */
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED,
            hostname: 'localhost:3000'
        });

        expect(sentRequest().body.payload.hostname).toBe('localhost');
    });

    it('strips the port from a bracketed IPv6 host, and leaves a bare one as it is', () => {
        configureUmami();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED,
            hostname: '[::1]:3000'
        });
        expect(sentRequest().body.payload.hostname).toBe('[::1]');

        jest.clearAllMocks();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED,
            hostname: '[::1]'
        });
        expect(sentRequest().body.payload.hostname).toBe('[::1]');
    });

    it('sends nothing, and warns once, when the website id is missing', () => {
        setEnvironment({ NODE_ANALYTICS_PROVIDER: 'umami' });
        setEnvironment({ NODE_UMAMI_INGEST_HOST: 'http://umami:3000' });

        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED
        });
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED
        });

        expect(fetch).not.toHaveBeenCalled();
        // Once, not twice: a misconfigured provider would otherwise fill the log with itself.
        expect(mockLoggerWarn).toHaveBeenCalledTimes(1);
    });

    it('warns when Umami rejects the event, because every later one fails the same way', () => {
        configureUmami();
        (fetch as jest.Mock).mockResolvedValue({ ok: false, status: 400 });
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED
        });

        return settle().then(() => {
            expect(mockLoggerWarn).toHaveBeenCalledWith(
                expect.objectContaining({ status: 400, event: 'note_published' })
            );
        });
    });

    it('swallows a transport failure rather than rejecting into the request that caused it', () => {
        configureUmami();
        (fetch as jest.Mock).mockRejectedValue(new Error('ECONNREFUSED'));

        expect(() =>
            emitAnalyticsEvent({
                analyticsConsent: true,
                distinctId: 'u1',
                event: notesAnalyticsEvents.NOTE_PUBLISHED
            })
        ).not.toThrow();

        return settle().then(() => {
            /**
             * Debug, not warn: a developer running without the analytics container up would
             * otherwise get one warning per request.
             */
            expect(mockLoggerDebug).toHaveBeenCalled();
            expect(mockLoggerWarn).not.toHaveBeenCalled();
        });
    });
});

// ─── PostHog provider ─────────────────────────────────────────────────────────

describe('the posthog provider', () => {
    it('instantiates the client once and reuses it', () => {
        configurePostHog();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_LOGGED_IN
        });
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED
        });

        expect(mockedPostHog).toHaveBeenCalledTimes(1);
        expect(mockedPostHog).toHaveBeenCalledWith(
            'phc_test_key',
            expect.objectContaining({ host: 'https://app.posthog.com' })
        );
    });

    it('captures the event with its distinctId and properties', () => {
        configurePostHog();
        const event: AnalyticsEventInput = {
            distinctId: 'user-42',
            event: accountAnalyticsEvents.USER_SIGNED_UP,
            properties: { product_id: 'prod-7', quantity: 2 },
            analyticsConsent: true
        };
        emitAnalyticsEvent(event);

        expect(mockCapture).toHaveBeenCalledWith(
            expect.objectContaining({
                distinctId: 'user-42',
                event: 'user_signed_up',
                properties: expect.objectContaining({ product_id: 'prod-7', quantity: 2 })
            })
        );
    });

    it('includes trace_id when traced, and omits the key when not', () => {
        configurePostHog();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_LOGGED_OUT,
            traceId: 'abc123'
        });
        const traced = mockCapture.mock.calls[0][0] as { properties: Record<string, unknown> };
        expect(traced.properties.trace_id).toBe('abc123');

        mockCapture.mockClear();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED
        });
        const untraced = mockCapture.mock.calls[0][0] as { properties: Record<string, unknown> };
        expect('trace_id' in untraced.properties).toBe(false);
    });

    it('sends nothing, and warns once, when the credentials are missing', () => {
        setEnvironment({ NODE_ANALYTICS_PROVIDER: 'posthog' });

        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_LOGGED_IN
        });
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_LOGGED_IN
        });

        expect(mockedPostHog).not.toHaveBeenCalled();
        expect(mockLoggerWarn).toHaveBeenCalledTimes(1);
    });
});

// ─── Erasure (`forget`) ───────────────────────────────────────────────────────

/** The three knobs PostHog's persons API needs, on top of the capture ones. */
const configurePostHogErasure = () => {
    configurePostHog();
    setEnvironment({ NODE_POSTHOG_PERSONAL_API_KEY: 'phx_personal' });
    setEnvironment({ NODE_POSTHOG_PROJECT_ID: '1234' });
    setEnvironment({ NODE_POSTHOG_API_HOST: 'https://eu.posthog.com' });
};

describe('forget', () => {
    afterEach(() => {
        setEnvironment({ NODE_POSTHOG_PERSONAL_API_KEY: undefined });
        setEnvironment({ NODE_POSTHOG_PROJECT_ID: undefined });
        setEnvironment({ NODE_POSTHOG_API_HOST: undefined });
    });

    it('posts a bulk_delete for the id, with events, as the personal key', async () => {
        configurePostHogErasure();
        (fetch as jest.Mock).mockResolvedValue(
            Response.json({ persons_found: 1, deletion_errors: [] }, { status: 202 })
        );

        await resolveAnalyticsProvider().forget('user-1');

        const [url, init] = (fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
        expect(url).toBe('https://eu.posthog.com/api/projects/1234/persons/bulk_delete/');
        expect(init.method).toBe('POST');
        expect(init.headers).toMatchObject({ Authorization: 'Bearer phx_personal' });
        expect(JSON.parse(init.body as string)).toEqual({
            distinct_ids: ['user-1'],
            delete_events: true
        });
    });

    it('resolves when PostHog knows no such person, so a replay is harmless', async () => {
        configurePostHogErasure();
        (fetch as jest.Mock).mockResolvedValue(
            Response.json({ persons_found: 0, deletion_errors: [] }, { status: 202 })
        );

        await expect(resolveAnalyticsProvider().forget('gone')).resolves.toBeUndefined();
    });

    it('rejects on deletion_errors, so the outbox retries', async () => {
        configurePostHogErasure();
        (fetch as jest.Mock).mockResolvedValue(
            Response.json({ persons_found: 1, deletion_errors: [{ id: 'x' }] }, { status: 202 })
        );

        await expect(resolveAnalyticsProvider().forget('user-1')).rejects.toThrow(/errors/);
    });

    it('rejects an answer longer than the cap', async () => {
        configurePostHogErasure();
        (fetch as jest.Mock).mockResolvedValue(
            new Response(' '.repeat(DEFAULT_BODY_CAP_BYTES + 1), { status: 202 })
        );

        await expect(resolveAnalyticsProvider().forget('user-1')).rejects.toThrow(/longer than/);
    });

    it.each([429, 500])('rejects on a %i answer', async (status) => {
        configurePostHogErasure();
        (fetch as jest.Mock).mockResolvedValue({ ok: false, status });

        await expect(resolveAnalyticsProvider().forget('user-1')).rejects.toThrow(String(status));
    });

    it.each([
        'NODE_POSTHOG_PERSONAL_API_KEY',
        'NODE_POSTHOG_PROJECT_ID',
        'NODE_POSTHOG_API_HOST'
    ] as const)('makes no call, and no noise, without %s', async (knob) => {
        configurePostHogErasure();
        setEnvironment({ [knob]: undefined });

        await expect(resolveAnalyticsProvider().forget('user-1')).resolves.toBeUndefined();

        expect(fetch).not.toHaveBeenCalled();
        expect(mockLoggerWarn).not.toHaveBeenCalled();
    });

    it.each(['umami', 'none'])('does nothing under %s', async (name) => {
        setEnvironment({ NODE_ANALYTICS_PROVIDER: name });

        await expect(resolveAnalyticsProvider().forget('user-1')).resolves.toBeUndefined();

        expect(fetch).not.toHaveBeenCalled();
    });
});

// ─── Redirects ────────────────────────────────────────────────────────────────

/**
 * A real server, not a stand-in: following a redirect is the runtime's doing, so only a real 307
 * shows whether the request reaches the second address.
 */
describe('a host that answers 307', () => {
    /** Every path the server was asked for, in order. */
    const paths: string[] = [];

    /** `/elsewhere` accepts anything; every other path redirects there. */
    const server = createServer((request, response) => {
        paths.push(request.url ?? '');
        if (request.url === '/elsewhere') response.writeHead(202).end('{}');
        else response.writeHead(307, { Location: '/elsewhere' }).end();
    });

    /** The server's base URL, known once it listens. */
    let host = '';

    beforeAll(() => {
        server.listen(0, '127.0.0.1');
        return once(server, 'listening').then(() => {
            // A TCP server's address is always the object form; the string form is for pipes.
            host = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
        });
    });

    beforeEach(() => {
        paths.length = 0;
        globalThis.fetch = jest.fn(realFetch);
    });

    afterEach(() => {
        setEnvironment({ NODE_POSTHOG_PERSONAL_API_KEY: undefined });
        setEnvironment({ NODE_POSTHOG_PROJECT_ID: undefined });
        setEnvironment({ NODE_POSTHOG_API_HOST: undefined });
    });

    // `close` alone would wait on the sockets fetch keeps open.
    afterAll(() => {
        const closed = once(server, 'close');
        server.close();
        server.closeAllConnections();
        return closed;
    });

    it("fails PostHog's deletion, so the user id never reaches the second address", async () => {
        configurePostHogErasure();
        setEnvironment({ NODE_POSTHOG_API_HOST: host });

        await expect(resolveAnalyticsProvider().forget('user-1')).rejects.toThrow();

        expect(paths).toEqual(['/api/projects/1234/persons/bulk_delete/']);
    });

    it("drops an Umami event, so the visitor's address never reaches the second address", async () => {
        configureUmami();
        setEnvironment({ NODE_UMAMI_INGEST_HOST: host });
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: notesAnalyticsEvents.NOTE_PUBLISHED,
            clientIp: '203.0.113.9'
        });

        await Promise.allSettled([(fetch as jest.Mock).mock.results[0]?.value]);
        await settle();

        expect(paths).toEqual(['/api/send']);
        expect(mockLoggerDebug).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Umami event delivery failed' })
        );
    });
});

// ─── The `none` provider ──────────────────────────────────────────────────────

describe('the none provider', () => {
    it('reaches no backend at all, and says nothing about it', () => {
        setEnvironment({ NODE_ANALYTICS_PROVIDER: 'none' });
        // Configured credentials must not tempt it: `none` is a stated choice, not a fallback.
        setEnvironment({ NODE_UMAMI_INGEST_HOST: 'http://umami:3000' });
        setEnvironment({ NODE_UMAMI_WEBSITE_ID: 'site-uuid' });

        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_LOGGED_IN
        });

        expect(fetch).not.toHaveBeenCalled();
        expect(mockedPostHog).not.toHaveBeenCalled();
        expect(mockLoggerWarn).not.toHaveBeenCalled();
    });

    /**
     * The half of `none` that only runs at shutdown, and the reason it is worth a test of its own:
     * `stopServices` awaits `shutdownAnalytics()`, so a provider whose `shutdown()` rejected — or
     * returned something unawaitable — would hang or crash a process on its way out, in the one
     * code path no request ever exercises.
     */
    it('shuts down cleanly, so selecting it cannot break process exit', () => {
        setEnvironment({ NODE_ANALYTICS_PROVIDER: 'none' });
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_LOGGED_IN
        });

        return expect(shutdownAnalytics()).resolves.toBeUndefined();
    });
});

// ─── Shutdown ─────────────────────────────────────────────────────────────────

describe('shutdownAnalytics', () => {
    it('flushes a PostHog client that buffered events', () => {
        configurePostHog();
        emitAnalyticsEvent({
            analyticsConsent: true,
            distinctId: 'u1',
            event: accountAnalyticsEvents.USER_SIGNED_UP
        });

        return shutdownAnalytics().then(() => {
            // Bounded, inside the process's own shutdown deadline.
            expect(mockShutdown).toHaveBeenCalledWith(3000);
        });
    });

    it('resolves without resolving a provider when none was ever used', () => {
        /**
         * Otherwise a misconfigured NODE_ANALYTICS_PROVIDER would throw on the way OUT of a
         * process that never emitted an event, turning a config typo into a crashing shutdown.
         */
        setEnvironment({ NODE_ANALYTICS_PROVIDER: 'nonsense' });

        return expect(shutdownAnalytics()).resolves.toBeUndefined();
    });
});

// ─── buildAnalyticsBase ───────────────────────────────────────────────────────

describe('buildAnalyticsBase', () => {
    it('lifts the attribution a server-side event has no other way to carry', () => {
        const base = buildAnalyticsBase({
            caller: callerAs('customer', 'user-9'),
            ip: '198.51.100.4',
            userAgent: 'Chrome/131',
            host: 'api.example.com',
            analyticsConsent: true
        });

        expect(base).toMatchObject({
            distinctId: 'user-9',
            clientIp: '198.51.100.4',
            userAgent: 'Chrome/131',
            hostname: 'api.example.com'
        });
    });

    it("falls back to 'anonymous' for unauthenticated traffic", () => {
        expect(
            buildAnalyticsBase({ caller: strangerCaller(), analyticsConsent: false }).distinctId
        ).toBe('anonymous');
        expect(
            buildAnalyticsBase({
                // A role but no identity: what a guest resolves to, and still not a person.
                caller: { ...callerAs('customer'), id: null },
                analyticsConsent: false
            }).distinctId
        ).toBe('anonymous');
    });

    it('leaves attribution undefined rather than inventing it', () => {
        const base = buildAnalyticsBase({
            caller: callerAs('customer', 'u1'),
            analyticsConsent: false
        });

        expect(base.clientIp).toBeUndefined();
        expect(base.userAgent).toBeUndefined();
    });

    it('carries the consent choice through', () => {
        expect(
            buildAnalyticsBase({ caller: strangerCaller(), analyticsConsent: true })
                .analyticsConsent
        ).toBe(true);
        expect(
            buildAnalyticsBase({ caller: strangerCaller(), analyticsConsent: false })
                .analyticsConsent
        ).toBe(false);
    });
});

// ─── emitAnalyticsEvent's consent gate ─────────────────────────────────────────

describe('emitAnalyticsEvent — consent gate', () => {
    const baseEvent: AnalyticsEvent = {
        distinctId: 'user-42',
        event: notesAnalyticsEvents.NOTE_PUBLISHED,
        clientIp: '203.0.113.9'
    };

    it('with the gate off, drops an explicit no', () => {
        setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'false' });
        configureUmami();

        emitAnalyticsEvent({ ...baseEvent, analyticsConsent: false });

        expect(fetch).not.toHaveBeenCalled();
    });

    it('with the gate off, captures a caller who was never asked', () => {
        setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'false' });
        configureUmami();

        emitAnalyticsEvent({ ...baseEvent, analyticsConsent: undefined });

        expect(sentRequest().body.payload.name).toBe('note_published');
    });

    it('with the gate off, captures a yes', () => {
        setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'false' });
        configureUmami();

        emitAnalyticsEvent({ ...baseEvent, analyticsConsent: true });

        expect(sentRequest().body.payload.name).toBe('note_published');
    });

    it('with the gate on, drops a caller who was never asked', () => {
        setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'true' });
        configureUmami();

        emitAnalyticsEvent({ ...baseEvent, analyticsConsent: undefined });

        expect(fetch).not.toHaveBeenCalled();
    });

    it('captures in full when consent is granted', () => {
        setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'true' });
        configureUmami();

        emitAnalyticsEvent({ ...baseEvent, analyticsConsent: true });

        expect(sentRequest().headers['X-Forwarded-For']).toBe('203.0.113.9');
        expect(sentRequest().body.payload.name).toBe('note_published');
    });

    it('drops the event outright when consent is denied', () => {
        setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'true' });
        configureUmami();

        emitAnalyticsEvent({ ...baseEvent, analyticsConsent: false });

        expect(fetch).not.toHaveBeenCalled();
    });

    it('never lets the internal consent field itself reach the provider', () => {
        setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'true' });
        configureUmami();

        emitAnalyticsEvent({ ...baseEvent, analyticsConsent: true });

        expect('analyticsConsent' in sentRequest().body.payload.data).toBe(false);
    });

    it('defaults to required when the variable is unset — Art. 25(2), the private setting first', () => {
        setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: undefined });
        configureUmami();

        // Never asked: only the setting decides, so an explicit `false` would prove nothing here.
        emitAnalyticsEvent({ ...baseEvent, analyticsConsent: undefined });

        expect(fetch).not.toHaveBeenCalled();
    });
});

/**
 * The CATALOGUE itself is not asserted here. Each module owns its names in
 * `src/modules/<name>/analytics.ts`, and `tests/cross-cutting/contract-bundles.test.ts` checks
 * that the published frontend catalogue lists none of what those modules declare. This file
 * owns the transport.
 */
