/**
 * A render in flight when the process is told to stop: the whole path from `shutdownInfra`
 * through the module's `settle` hook to the browser. Shutdown must wait for the render (so the
 * Chromium it launched is closed, not orphaned) and must give up at the hook's share of the
 * budget (so a hung one cannot hold the exit hostage).
 *
 * `puppeteer-core` and every store `shutdownInfra` closes are stubbed; what is under test is the
 * order and the ceiling.
 */
import { shutdownInfra, SHUTDOWN_SHARES } from '@infrastructure/runtime/server-lifecycle';
import { stopDatabase } from '@infrastructure/runtime/database';
import { setEnvironment } from '@tests/environment';
import browser from '../../module';
import { renderHtmlToPdf } from '../../services/pdf';

/** What happened, in order: the browser closing, the database closing. */
const calls: string[] = [];

/** Lets the held print finish; set by `holdPrint`. */
let releasePrint: () => void = () => undefined;

/** Stands in for the browser's `close`. */
const close = jest.fn(() => {
    calls.push('browser closed');
    return Promise.resolve();
});

/** A tab whose `pdf()` stays open until {@link releasePrint} is called. */
const newPage = jest.fn(() =>
    Promise.resolve({
        setJavaScriptEnabled: () => Promise.resolve(),
        setRequestInterception: () => Promise.resolve(),
        on: () => undefined,
        setContent: () => Promise.resolve(),
        pdf: () =>
            new Promise<Uint8Array>((resolve) => {
                releasePrint = () => resolve(new Uint8Array([37, 80, 68, 70]));
            })
    })
);

jest.mock('puppeteer-core', () => ({
    __esModule: true,
    default: { launch: () => Promise.resolve({ newPage, close }) }
}));
jest.mock('@infrastructure/adapters/queue', () => ({ __esModule: true, stopQueue: jest.fn() }));
jest.mock('@infrastructure/runtime/database', () => ({
    __esModule: true,
    stopDatabase: jest.fn()
}));
jest.mock('@infrastructure/adapters/cache', () => ({ __esModule: true, stopCache: jest.fn() }));
jest.mock('@infrastructure/adapters/pubsub', () => ({ __esModule: true, stopPubSub: jest.fn() }));
jest.mock('@infrastructure/http/middlewares/idempotency', () => ({
    __esModule: true,
    settleIdempotencyMarks: jest.fn(() => Promise.resolve())
}));
jest.mock('@infrastructure/adapters/limits-redis', () => ({
    __esModule: true,
    stopLimitsRedis: jest.fn()
}));
jest.mock('@infrastructure/i18n', () => ({
    __esModule: true,
    stopLocaleOverrideRefresh: jest.fn()
}));
jest.mock('@infrastructure/observability/analytics', () => ({
    __esModule: true,
    shutdownAnalytics: jest.fn()
}));
jest.mock('@infrastructure/runtime/otel-sdk', () => ({
    __esModule: true,
    shutdownTracing: jest.fn()
}));

/** One tick, so a render already started has reached its held print. */
const nextTick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

/**
 * The teardown as `createStop` builds it: the module's `settle`, given the module share of the
 * budget by `shutdownInfra`.
 */
const stopWithBrowser = () =>
    shutdownInfra(
        undefined,
        undefined,
        (timeoutMs) => browser.settle?.(timeoutMs) ?? Promise.resolve()
    );

beforeEach(() => {
    calls.length = 0;
    close.mockClear();
    jest.mocked(stopDatabase).mockImplementation(() => {
        calls.push('database closed');
        return Promise.resolve();
    });
});

describe('shutdown with a render in flight', () => {
    it('waits for the render, and its browser is closed before the stores are', async () => {
        setEnvironment({ NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS: '60000' });
        const render = renderHtmlToPdf('<p>slow</p>');
        await nextTick();

        const stopped = stopWithBrowser();
        await nextTick();
        expect(calls).toEqual([]);

        releasePrint();
        await stopped;

        await expect(render).resolves.toBeInstanceOf(Uint8Array);
        expect(calls).toEqual(['browser closed', 'database closed']);
    });

    it("gives up at the hook's share of the budget, so a hung render cannot hold the exit", async () => {
        const budgetMs = 400;
        setEnvironment({ NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS: String(budgetMs) });
        const render = renderHtmlToPdf('<p>hung</p>');
        await nextTick();

        const startedAt = Date.now();
        await stopWithBrowser();
        const waitedMs = Date.now() - startedAt;

        // The render is still held, yet the stores closed, after about the module share and no more.
        expect(calls).toEqual(['database closed']);
        expect(waitedMs).toBeGreaterThanOrEqual(budgetMs * SHUTDOWN_SHARES.modules - 20);
        expect(waitedMs).toBeLessThan(budgetMs);

        // Released only now, so the next case starts with nothing in flight.
        releasePrint();
        await render;
    });
});
