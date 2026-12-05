/**
 * @module
 * The totals other modules add to the metrics overview (`AppModule.figures`): who registered
 * them, and reading them for one answer. This module names no figure and imports no sibling.
 *
 * @see docs/modules/observability.md#overview-figures
 */

import { logger } from '@infrastructure/adapters/logger';
import type { ObservabilityFigure } from '@types';

/** Every module's figures keyed `<module>.<name>`, empty until `onRegistered` supplies them. */
let figures: Readonly<Record<string, () => Promise<number>>> = {};

/**
 * Declare the modules' figures, replacing any previous set. Called once at boot, from
 * `../module.ts`'s `onRegistered`; tests call it again to install a fixture and to restore.
 *
 * @param registered - the lookup `resolveFigures` built
 */
export const setFigures = (registered: Readonly<Record<string, () => Promise<number>>>): void => {
    figures = registered;
};

/**
 * Read every registered figure, in registration order, all at once.
 *
 * A figure that cannot be read costs only itself: it is logged and answered as `{ key }` without a
 * `value`, so a client can tell it from zero. No timeout of its own: the database's
 * `NODE_MONGO_MAX_TIME_MS` ends a slow query, and that lands in the failure branch.
 *
 * @returns `undefined` when no module registered one, so the answer carries no `figures` member
 */
export const readFigures = (): Promise<ObservabilityFigure[] | undefined> => {
    const entries = Object.entries(figures);
    if (entries.length === 0) return Promise.resolve(undefined);

    return Promise.all(
        entries.map(([key, read]) =>
            // `Promise.resolve().then` so a synchronous throw from `read` is caught like a rejection.
            Promise.resolve()
                .then(read)
                .then((value): ObservabilityFigure => ({ key, value }))
                .catch((error: unknown): ObservabilityFigure => {
                    logger.error({
                        message: 'overview figure could not be read',
                        figure: key,
                        error
                    });
                    return { key };
                })
        )
    );
};
