/**
 * Unit tests for the tracing utilities
 *
 * Tests cover:
 *  - withSpan: success path ends the span with OK status
 *  - withSpan: error path records the exception and re-throws
 *  - getActiveSpanContext: returns IDs when a span is active
 *  - getActiveSpanContext: returns undefined when no span is active
 *  - recordErrorOnActiveSpan: marks the span as error and records exception
 */

import { context, trace } from '@opentelemetry/api';
import { setEnvironment } from '@tests/environment';
import {
    InMemorySpanExporter,
    SimpleSpanProcessor,
    StackContextManager,
    TracerProvider
} from '@opentelemetry/sdk-trace';
import { getTracer, withSpan, recordErrorOnActiveSpan } from '@infrastructure/observability/tracer';
import { getActiveSpanContext } from '@infrastructure/observability/span-context';

/**
 * ---------------------------------------------------------------------------
 * Test tracer provider + in-memory exporter (no full SDK needed in tests)
 * ---------------------------------------------------------------------------
 */

// Each describe block sets up and tears down its own provider to stay isolated.
/** Installs an in-memory tracer provider for the case. */
const setupTestProvider = () => {
    const exporter = new InMemorySpanExporter();
    const provider = new TracerProvider({
        spanProcessors: [new SimpleSpanProcessor({ exporter })]
    });
    // The provider and a context manager are installed by hand, as a provider has no `register()`.
    trace.setGlobalTracerProvider(provider);
    context.setGlobalContextManager(new StackContextManager().enable());
    return { exporter, provider };
};

/** Shuts the tracer provider down. */
const teardownTestProvider = async (provider: TracerProvider) => {
    await provider.shutdown();
    trace.disable();
    context.disable();
};

/**
 * ---------------------------------------------------------------------------
 * withSpan — success path
 * ---------------------------------------------------------------------------
 */

describe('withSpan — success', () => {
    let exporter: InMemorySpanExporter;
    let provider: TracerProvider;

    beforeEach(() => {
        ({ exporter, provider } = setupTestProvider());
    });

    afterEach(async () => {
        await teardownTestProvider(provider);
    });

    it('resolves with the callback return value', async () => {
        const result = await withSpan('my-span', () => Promise.resolve(42));
        expect(result).toBe(42);
    });

    it('exports a finished span with the given name', async () => {
        await withSpan('export-test', () => Promise.resolve('done'));
        const spans = exporter.getFinishedSpans();
        expect(spans.some((s) => s.name === 'export-test')).toBe(true);
    });
});

/**
 * ---------------------------------------------------------------------------
 * withSpan — error path
 * ---------------------------------------------------------------------------
 */

/**
 * A span callback that throws before it ever returns a promise.
 * @throws {Error} synchronously, before it returns a promise
 */
const throwing = (): Promise<never> => {
    throw new Error('sync');
};

describe('withSpan — error', () => {
    let exporter: InMemorySpanExporter;
    let provider: TracerProvider;

    beforeEach(() => {
        ({ exporter, provider } = setupTestProvider());
    });

    afterEach(async () => {
        await teardownTestProvider(provider);
    });

    it('re-throws the error', async () => {
        await expect(
            withSpan('failing-span', () => Promise.reject(new Error('oops')))
        ).rejects.toThrow('oops');
    });

    it('still ends the span even when the callback throws', async () => {
        await expect(
            withSpan('failing-span-2', () => Promise.reject(new Error('boom')))
        ).rejects.toThrow('boom');
        const spans = exporter.getFinishedSpans();
        expect(spans.some((s) => s.name === 'failing-span-2')).toBe(true);
    });

    it('ends the span and rejects when the callback throws synchronously', async () => {
        await expect(withSpan('sync-throw-span', throwing)).rejects.toThrow('sync');
        expect(exporter.getFinishedSpans().some((s) => s.name === 'sync-throw-span')).toBe(true);
    });

    it('records an exception event on the span', async () => {
        await expect(
            withSpan('exc-span', () => Promise.reject(new Error('exception message')))
        ).rejects.toThrow('exception message');
        const spans = exporter.getFinishedSpans();
        const span = spans.find((s) => s.name === 'exc-span');
        const exceptionEvent = span?.events.find((e) => e.name === 'exception');
        expect(exceptionEvent).toBeDefined();
        expect(exceptionEvent?.attributes?.['exception.message']).toBe('exception message');
    });

    it('keeps the stack trace in a relaxed environment', async () => {
        setEnvironment({ NODE_ENV: 'development' });
        await expect(withSpan('dev-span', () => Promise.reject(new Error('x')))).rejects.toThrow(
            'x'
        );

        const event = exporter
            .getFinishedSpans()
            .find((s) => s.name === 'dev-span')
            ?.events.find((e) => e.name === 'exception');
        expect(event?.attributes?.['exception.stacktrace']).toEqual(expect.any(String));
    });

    it('records no stack trace and no message in production', async () => {
        setEnvironment({ NODE_ENV: 'production' });
        await expect(
            withSpan('prod-span', () => Promise.reject(new TypeError('dup key {email: "a@b.c"}')))
        ).rejects.toThrow(TypeError);

        const event = exporter
            .getFinishedSpans()
            .find((s) => s.name === 'prod-span')
            ?.events.find((e) => e.name === 'exception');
        expect(event?.attributes).toEqual({ 'exception.type': 'TypeError' });
    });

    it('puts only the error type in the status in production, and the message in development', async () => {
        const failed = async (name: string) => {
            await expect(
                withSpan(name, () => Promise.reject(new TypeError('dup key {email: "a@b.c"}')))
            ).rejects.toThrow(TypeError);
            return exporter.getFinishedSpans().find((s) => s.name === name);
        };

        setEnvironment({ NODE_ENV: 'production' });
        const production = await failed('status-prod');
        setEnvironment({ NODE_ENV: 'development' });
        const development = await failed('status-dev');

        expect(production?.status.message).toBe('TypeError');
        expect(production?.attributes['error.type']).toBe('TypeError');
        expect(development?.status.message).toBe('dup key {email: "a@b.c"}');
    });
});

/**
 * ---------------------------------------------------------------------------
 * getActiveSpanContext
 * ---------------------------------------------------------------------------
 */

describe('getActiveSpanContext', () => {
    let provider: TracerProvider;

    beforeEach(() => {
        ({ provider } = setupTestProvider());
    });

    afterEach(async () => {
        await teardownTestProvider(provider);
    });

    it('returns undefined IDs when no span is active', () => {
        const result = getActiveSpanContext();
        expect(result.traceId).toBeUndefined();
        expect(result.spanId).toBeUndefined();
    });

    it('returns valid IDs within an active span', () => {
        getTracer().startActiveSpan('ctx-test', (span) => {
            const result = getActiveSpanContext();
            expect(result.traceId).toMatch(/^[\da-f]{32}$/);
            expect(result.spanId).toMatch(/^[\da-f]{16}$/);
            span.end();
        });
    });
});

/**
 * ---------------------------------------------------------------------------
 * recordErrorOnActiveSpan
 * ---------------------------------------------------------------------------
 */

describe('recordErrorOnActiveSpan', () => {
    let exporter: InMemorySpanExporter;
    let provider: TracerProvider;

    beforeEach(() => {
        ({ exporter, provider } = setupTestProvider());
    });

    afterEach(async () => {
        await teardownTestProvider(provider);
    });

    it('does not throw when no span is active', () => {
        expect(() => recordErrorOnActiveSpan(new Error('no span'))).not.toThrow();
    });

    it('records no stack trace in production', () => {
        setEnvironment({ NODE_ENV: 'production' });
        const tracer = getTracer();
        tracer.startActiveSpan('prod-active', (span) => {
            recordErrorOnActiveSpan(new Error('x'));
            span.end();
        });

        const event = exporter
            .getFinishedSpans()
            .find((s) => s.name === 'prod-active')
            ?.events.find((e) => e.name === 'exception');
        expect(event?.attributes).toEqual({ 'exception.type': 'Error' });
        expect(event?.attributes).not.toHaveProperty(['exception.stacktrace']);
    });

    it('keeps only where it failed, the top app frame, on the span in production', () => {
        setEnvironment({ NODE_ENV: 'production' });
        const tracer = getTracer();
        tracer.startActiveSpan('prod-frame', (span) => {
            recordErrorOnActiveSpan(new Error('x'));
            span.end();
        });

        const span = exporter.getFinishedSpans().find((s) => s.name === 'prod-frame');
        expect(span?.attributes).toMatchObject({
            'code.filepath': 'tests/unit/infrastructure/observability/tracer.test.ts',
            'code.lineno': expect.any(Number)
        });
        expect(span?.events.find((e) => e.name === 'exception')?.attributes).toEqual({
            'exception.type': 'Error'
        });
    });

    it('adds no code.* attribute in a relaxed environment, where the stack says it', () => {
        setEnvironment({ NODE_ENV: 'development' });
        const tracer = getTracer();
        tracer.startActiveSpan('dev-frame', (span) => {
            recordErrorOnActiveSpan(new Error('x'));
            span.end();
        });

        const span = exporter.getFinishedSpans().find((s) => s.name === 'dev-frame');
        expect(span?.attributes).not.toHaveProperty(['code.filepath']);
    });

    it('adds no code.* attribute when no frame is the repository own', () => {
        setEnvironment({ NODE_ENV: 'production' });
        const error = Object.assign(new Error('x'), { stack: 'Error: x\n    at y (node:fs:2:2)' });
        const tracer = getTracer();
        tracer.startActiveSpan('no-frame', (span) => {
            recordErrorOnActiveSpan(error);
            span.end();
        });

        const span = exporter.getFinishedSpans().find((s) => s.name === 'no-frame');
        expect(span?.attributes).not.toHaveProperty(['code.filepath']);
    });

    it('records the exception event on the active span', () => {
        getTracer().startActiveSpan('err-span', (span) => {
            recordErrorOnActiveSpan(new Error('recorded'));
            span.end();
        });
        const spans = exporter.getFinishedSpans();
        const span = spans.find((s) => s.name === 'err-span');
        const exceptionEvent = span?.events.find((e) => e.name === 'exception');
        expect(exceptionEvent).toBeDefined();
        expect(exceptionEvent?.attributes?.['exception.message']).toBe('recorded');
    });

    it('accepts non-Error values', () => {
        getTracer().startActiveSpan('str-err-span', (span) => {
            // Should not throw — string errors are handled gracefully.
            recordErrorOnActiveSpan('string error');
            span.end();
        });
        const spans = exporter.getFinishedSpans();
        expect(spans.some((s) => s.name === 'str-err-span')).toBe(true);
    });
});
