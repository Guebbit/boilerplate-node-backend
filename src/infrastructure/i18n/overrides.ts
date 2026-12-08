/**
 * @module
 * The database overlay: admin-edited copy layered on top of the deployed dictionaries under
 * `./catalog`, plus which registered languages are switched on or off (`./served`). Nothing here
 * is awaited on the request path, a refresh restores the file baseline before re-applying
 * overrides, and only a language with a deployed file can be overridden. One refresh fills both,
 * so the copy and the list of served languages never come from two different reads.
 *
 * @see docs/understand/i18n.md#database-overrides
 */

import i18next from 'i18next';
import { logger } from '@infrastructure/adapters/logger';
import { listSupportedLocales, readLocaleDictionary } from './catalog';
import { resetServedLanguages, setServedLanguages } from './served';
import { localeConfig } from '@infrastructure/i18n/config';

/** What one refresh learns from the database: the copy, and which registered languages are on. */
export interface LocaleOverlay {
    /**
     * The current overrides, keyed by locale, already nested.
     *
     * Nested rather than flat: only the translation module can expand a dotted key safely (it refuses
     * `__proto__` and rejects an ambiguous string/group key), so `infrastructure` must not redo that.
     */
    overrides: Record<string, Record<string, unknown>>;
    /** Tags of the registered languages that are switched on. */
    activeTags: readonly string[];
    /** Tags of the registered languages that are switched off. */
    inactiveTags: readonly string[];
}

/** Supplies the current {@link LocaleOverlay}; a rejection leaves the last good one in place. */
export type LocaleOverrideProvider = () => Promise<LocaleOverlay>;

/** The registered provider, or `undefined` before the composition root has supplied one. */
let overrideProvider: LocaleOverrideProvider | undefined;

/**
 * Declare where overrides come from, replacing any previous provider.
 *
 * Unregistered is a valid state and the default one: unit tests that resolve a key without booting
 * the app get the deployed files and nothing else.
 */
export const registerLocaleOverrideProvider = (provider?: LocaleOverrideProvider): void => {
    overrideProvider = provider;
};

/**
 * Whether a provider is registered — what {@link startLocaleOverrideRefresh}'s only caller asks
 * before starting a timer that would otherwise tick forever calling a no-op.
 */
export const isLocaleOverrideAvailable = (): boolean => overrideProvider !== undefined;

/** Put every supported language back on its deployed files, dropping any applied override. */
const restoreFileBaseline = (): void => {
    for (const locale of listSupportedLocales())
        i18next.addResourceBundle(locale, 'translation', readLocaleDictionary(locale), true, true);
};

/**
 * Restore every supported language to its deployed files, and forget which registered languages
 * are on or off.
 *
 * The path a failed refresh does NOT take — a provider that throws leaves the last good overlay in
 * place, because stale copy beats copy that reverts itself every time Mongo hiccups. This exists
 * for shutdown and for tests, which need a clean instance rather than a plausible one.
 */
export const resetLocaleOverrides = (): void => {
    restoreFileBaseline();
    resetServedLanguages();
};

/**
 * Re-apply the file baseline and layer the current overrides on top of it.
 *
 * `deep` and `overwrite` are both on: an override names one leaf, and the other keys of its
 * namespace must survive the merge.
 *
 * @param overridesByLocale - nested override trees, keyed by locale
 */
const applyLocaleOverrides = (overridesByLocale: Record<string, Record<string, unknown>>): void => {
    const supported = new Set(listSupportedLocales());

    /**
     * EVERY supported language is restored, not only the ones with overrides here — deleting a
     * language's last override must restore it, not leave it unchanged. Synchronous so nothing
     * observes the language briefly back on its file baseline.
     */
    restoreFileBaseline();

    const skipped: string[] = [];

    for (const [locale, overrides] of Object.entries(overridesByLocale)) {
        if (!supported.has(locale)) {
            skipped.push(locale);
            continue;
        }

        /**
         * i18next `addResourceBundle(lng, ns, resources, deep, overwrite)`: merge into the existing
         * `translation` namespace (deep = true), the database copy winning (overwrite = true).
         * https://www.i18next.com/overview/api#addresourcebundle
         */
        i18next.addResourceBundle(locale, 'translation', overrides, true, true);
    }

    if (skipped.length > 0)
        // Stryker disable all
        logger.warn(
            'applyLocaleOverrides - overrides stored for languages this API cannot answer',
            {
                detail: `no dictionary file is deployed for ${skipped.join(', ')}; rows ignored`
            }
        );
    // Stryker restore all
};

/**
 * Apply one refresh: the copy, and which registered languages are served.
 *
 * @param overlay - what the provider read
 */
const applyLocaleOverlay = (overlay: LocaleOverlay): void => {
    applyLocaleOverrides(overlay.overrides);
    setServedLanguages(overlay.activeTags, overlay.inactiveTags);
};

/**
 * Pull the current overlay and apply it. Never rejects.
 *
 * Swallowing the failure is the whole point: this runs at boot, on a timer and after every admin
 * write, and none of those callers has a user to report to. A database that cannot be read costs
 * the overrides and nothing else.
 */
export const refreshLocaleOverrides = (): Promise<void> => {
    if (!overrideProvider) return Promise.resolve();

    return overrideProvider()
        .then((overlay) => applyLocaleOverlay(overlay))
        .catch((error: unknown) => {
            // Stryker disable all
            logger.warn(
                'refreshLocaleOverrides - locale overlay unavailable, keeping the last set',
                {
                    error
                }
            );
            // Stryker restore all
        });
};

/** How long a worker may serve copy edited by another worker. */
export const getOverrideRefreshMs = (): number => localeConfig().NODE_LOCALE_OVERRIDE_REFRESH_MS;

/** The interval handle from {@link startLocaleOverrideRefresh}, or `undefined` when stopped. */
let refreshTimer: NodeJS.Timeout | undefined;

/**
 * Start re-reading the overrides on an interval, so an edit made on one copy of the app reaches the others.
 *
 * `unref` so the timer never holds the process open — a process with nothing left to do must exit,
 * and a pending copy refresh is not a reason to stay.
 *
 * NOT behind `withLease` (`@infrastructure/persistence/lease`) — and not because N Mongo reads a
 * minute are cheap, though they are.
 *
 * Wrong shape: a lease picks ONE runner and skips the rest, which is right for a job whose effect
 *              is durable and shared (an anonymisation pass writes to Mongo once, for everyone).
 *              This refresh writes to `i18next`'s resource bundle, which is PER PROCESS — every
 *              process holds its own copy and must apply the update itself, or it keeps serving
 *              stale copy until it restarts. Leasing this would starve N-1 copies, not save work.
 * Real fix:    if the 60s staleness window ever stops being fine, broadcast the update as a domain
 *              event over the existing bus — this repo has no such primitive today.
 */
export const startLocaleOverrideRefresh = (): void => {
    if (refreshTimer) return;
    // eslint-disable-next-line @typescript-eslint/no-floating-promises -- refreshLocaleOverrides never rejects (it logs and keeps the last overlay)
    refreshTimer = setInterval(() => void refreshLocaleOverrides(), getOverrideRefreshMs());
    refreshTimer.unref();
};

/** Stop the interval. Called by the shutdown path and by tests. */
export const stopLocaleOverrideRefresh = (): void => {
    if (!refreshTimer) return;
    clearInterval(refreshTimer);
    refreshTimer = undefined;
};
