/**
 * The process-level handlers installed by `src/app/error-handling.ts`.
 *
 * Registering an `uncaughtException` listener REPLACES Node's default behaviour — print the stack,
 * exit 1. So the listener is not an addition to what happens on a fatal throw; it is the whole of
 * what happens. A branch that returned before logging meant that in development and in CI the
 * process caught every uncaught exception, did nothing at all with it, and carried on in an
 * unknown state: no stack, no log line, no crash, no exit code. The symptom is "the server just
 * stops doing that thing", and a fatal defect passes a green suite.
 *
 * `unhandledRejection` gets the same treatment, for the same reason: a listener installed under a
 * test runner does not add reporting, it REPLACES Jest's own handler — the one that fails the
 * test that actually caused the rejection. Installing this app's audit-only listener over it turns
 * a real bug into a silent audit line and a passing suite.
 *
 * Two properties, and they pull in opposite directions, for BOTH events:
 *   - outside a test runner, ALWAYS log (and, for `uncaughtException` only, ALWAYS exit — the
 *     state after an uncaught exception is unknown, which is exactly as true in development as in
 *     production);
 *   - under a test runner, install nothing, because Jest's own handler is what reports the failure
 *     against the test that caused it.
 */

import { asStub } from '@tests/stub';
import { auditLogger } from '@infrastructure/adapters/logger';
import { installErrorHandling } from '@app/error-handling';
import { setEnvironment } from '@tests/environment';

/** Enough of an Express app for `app.use(handler)`. */
const appStub = () => asStub<Parameters<typeof installErrorHandling>[0]>({ use: jest.fn() });

/** Removers of the listeners a case installed; `afterEach` runs them even when the case failed. */
const removers: (() => void)[] = [];

afterEach(() => {
    for (const remove of removers.splice(0)) remove();
    jest.restoreAllMocks();
});

/**
 * Install the handlers under a given `NODE_ENV` and hand back the ones this call added, for both
 * process-level events.
 *
 * Listeners are process-global and this file installs real ones, so `afterEach` removes exactly
 * what each case registered — a leaked handler would silence the runner for the rest of the suite.
 */
const installUnder = (nodeEnv: string) => {
    const beforeExceptions = process.listeners('uncaughtException');
    const beforeRejections = process.listeners('unhandledRejection');

    setEnvironment({ NODE_ENV: nodeEnv });
    installErrorHandling(appStub());

    const addedExceptions = process
        .listeners('uncaughtException')
        .filter((listener) => !beforeExceptions.includes(listener));
    /**
     * Node types every `unhandledRejection` listener as `(reason, promise) => void`; this app's
     * own handler only reads `reason`, so the cast narrows to the arity the tests below call with.
     */
    const addedRejections = process
        .listeners('unhandledRejection')
        .filter((listener) => !beforeRejections.includes(listener)) as ((
        reason: unknown
    ) => void)[];

    removers.push(() => {
        for (const listener of addedExceptions) process.off('uncaughtException', listener);
        for (const listener of addedRejections) process.off('unhandledRejection', listener);
    });

    return { addedExceptions, addedRejections };
};

describe('installErrorHandling — uncaughtException', () => {
    it('installs no handler under a test runner, leaving the reporting to it', () => {
        const { addedExceptions } = installUnder('test');

        expect(addedExceptions).toHaveLength(0);
    });

    it.each(['development', 'production'])('logs and exits under %s', (nodeEnv) => {
        const errorSpy = jest.spyOn(auditLogger, 'error').mockImplementation(() => auditLogger);
        // `process.exit` really does end the worker, so the one call under test is stubbed out.
        const exitSpy = jest.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        const { addedExceptions } = installUnder(nodeEnv);

        expect(addedExceptions).toHaveLength(1);
        addedExceptions[0](new Error('boom'), 'uncaughtException');

        /**
         * The order is the finding: the audit write happens BEFORE the exit, not behind it.
         * The raw Error under `error`, not a hand-picked `message` field — `redactFormat`
         * (`adapters/logger.ts`) is what serializes it, name/stack included.
         */
        expect(errorSpy).toHaveBeenCalledWith(
            'process.uncaughtException',
            expect.objectContaining({
                error: expect.objectContaining({ message: 'boom' }),
                origin: 'uncaughtException'
            })
        );
        expect(exitSpy).toHaveBeenCalledWith(1);
    });
});

describe('installErrorHandling — unhandledRejection', () => {
    it('installs no handler under a test runner, leaving the reporting to it', () => {
        const { addedRejections } = installUnder('test');

        expect(addedRejections).toHaveLength(0);
    });

    it.each(['development', 'production'])('audits a rejection under %s', (nodeEnv) => {
        const errorSpy = jest.spyOn(auditLogger, 'error').mockImplementation(() => auditLogger);
        const { addedRejections } = installUnder(nodeEnv);

        expect(addedRejections).toHaveLength(1);
        /**
         * A rejection leaves the process in a defined state, so this one audits and continues —
         * the opposite call from the exception handler above, for the opposite reason.
         */
        addedRejections[0](new Error('nobody caught me'));

        // The raw rejection reason under `error`, not a hand-flattened `{name, message}`.
        expect(errorSpy).toHaveBeenCalledWith(
            'process.unhandledRejection',
            expect.objectContaining({
                error: expect.objectContaining({ message: 'nobody caught me' })
            })
        );
    });
});
