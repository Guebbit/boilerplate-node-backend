/**
 * @module
 * Where translations come from: discovery, the per-module merge, and the resources
 * `i18next.init()` is handed at boot. Files only — the database overlay in `./overrides` layers
 * on top of what this produces, one direction, never back. A project that changes where
 * dictionaries live edits this file and nothing else.
 *
 * @see docs/understand/i18n.md#two-tiers-and-they-never-merge
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Resource } from 'i18next';
import { isPlainObject } from '@infrastructure/object-guards';
import { localeConfig } from '@infrastructure/i18n/config';
import { baseLanguage, canonicalLocale } from './locale-tag';

/**
 * Where the shared dictionaries live. Resolved from this file rather than from `process.cwd()`, so
 * it is the same directory whether the entry point is `src/main.ts`, a Jest worker or a
 * migration.
 */
const LOCALES_DIRECTORY = path.join(__dirname, '..', '..', '..', 'shared', 'locales');

/**
 * The dictionary files of one directory, keyed by the canonical tag each one names: `pt-br.json`
 * is found as `pt-BR`, so a mis-cased file name is read rather than silently missing. Two files
 * naming one language (`pt-br.json` and `pt-BR.json`) refuse boot: which one wins would be luck
 * of the file system.
 *
 * @param directory - absolute path holding `<locale>.json` files
 * @returns canonical tag -> the file's name without `.json`; empty when the directory is absent
 * @throws {Error} when two files canonicalise to the same tag
 */
const dictionaryFilesIn = (directory: string): Map<string, string> => {
    const files = new Map<string, string>();
    if (!existsSync(directory)) return files;

    for (const fileName of readdirSync(directory).filter((name) => name.endsWith('.json'))) {
        const stem = path.basename(fileName, '.json');
        const tag = canonicalLocale(stem);
        const clash = files.get(tag);
        if (clash !== undefined)
            throw new Error(
                `Dictionary files "${clash}.json" and "${stem}.json" in ${directory} are the same language (${tag}). Keep one.`
            );
        files.set(tag, stem);
    }
    return files;
};

/**
 * The path of one language's dictionary file in a directory, or `undefined` when it has none.
 *
 * @param directory - absolute path holding `<locale>.json` files
 * @param locale - the canonical tag
 */
const dictionaryPathIn = (directory: string, locale: string): string | undefined => {
    const stem = dictionaryFilesIn(directory).get(locale);
    return stem === undefined ? undefined : path.join(directory, `${stem}.json`);
};

/** The locale a request falls back to when it asks for none. Read lazily, so a test can set it after import. */
export const getDefaultLocale = (): string => localeConfig().NODE_DEFAULT_LOCALE;

/** The locale a MISSING KEY falls back to. Same lazy read, same `.env-example` default. */
export const getFallbackLocale = (): string => localeConfig().NODE_FALLBACK_LOCALE;

/**
 * The locale chain a resolver query walks, most specific first: the exact tag, its base language,
 * then the deployment's fallback — deduplicated, since a base tag requested directly (`it`) must
 * not appear twice. All three are known before any query runs, which is what keeps resolution to
 * one index arm per page rather than a per-entity lookup.
 *
 * Pure locale-chain maths, no port, no registration — this is why it stays here rather than with
 * `kernel/translation.ts`'s port, the one thing in that file this repo's own precedent
 * (`kernel/authentication.ts`) would not move: a helper with no state and no module to answer it.
 */
export const localeCandidatesFor = (locale: string): string[] => {
    const canonical = canonicalLocale(locale);
    return [...new Set([canonical, baseLanguage(canonical), getFallbackLocale()])].filter(
        (tag) => tag.length > 0
    );
};

/**
 * Merged dictionaries by locale, filled on first read. The files are deployed with the build and
 * cannot change inside a running process, so re-reading them every refresh only blocks the event
 * loop. Cleared when the set of directories changes.
 */
const dictionaryCache = new Map<string, Record<string, unknown>>();

/** Memoised result of {@link listSupportedLocales}; `undefined` until the first call. */
let supportedLocalesCache: string[] | undefined;

/**
 * The locales this API can answer in — `NODE_SUPPORTED_LOCALES` when set, otherwise the
 * directory listing.
 *
 * Cached after the first call: `i18next.init()` reads this list once at boot, so a per-request
 * refresh could offer a language i18next was never given.
 */
export const listSupportedLocales = (): string[] => {
    if (supportedLocalesCache) return supportedLocalesCache;

    const declared = localeConfig().NODE_SUPPORTED_LOCALES;

    // The env var wins when set; otherwise the directory listing IS the declaration.
    supportedLocalesCache =
        declared.length > 0
            ? declared
            : [...dictionaryFilesIn(LOCALES_DIRECTORY).keys()].toSorted();

    return supportedLocalesCache;
};

/**
 * Drops the cached list so the next call re-reads the environment and the directory.
 *
 * For tests that change `NODE_SUPPORTED_LOCALES` — nothing in the running service should need it,
 * because a locale added after boot is not resolvable until `i18next.init()` runs again.
 */
export const resetSupportedLocales = (): void => {
    supportedLocalesCache = undefined;
    dictionaryCache.clear();
};

/**
 * Directories contributing dictionaries on top of the shared one, in registration order.
 *
 * A module owns its own copy — `infrastructure` sits below every module and cannot import one to
 * find them, so paths are handed in at boot instead (same inversion as `registerAuditSink`).
 */
let localeDirectories: string[] = [];

/**
 * Declare which directories contribute dictionaries, replacing any previous set.
 *
 * Must run BEFORE `i18next.init()`, because `loadLocaleResources()` is what init reads and it
 * resolves through here. `bootI18n` calls it with the enabled modules' `locales` paths.
 *
 * @param directories - absolute paths, each expected to hold `<locale>.json` files
 */
export const registerLocaleDirectories = (directories: string[]): void => {
    localeDirectories = [...directories];
    dictionaryCache.clear();
};

/** Read one dictionary file, or `undefined` when that directory does not carry the language. */
const readDictionaryFile = (
    directory: string,
    locale: string
): Record<string, unknown> | undefined => {
    const file = dictionaryPathIn(directory, locale);
    if (file === undefined) return undefined;
    // A locale dictionary of this repo: a JSON object whose leaves the loader walks as `unknown`.
    return JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
};

/**
 * Merge `source` into `target`, descending into plain objects.
 *
 * Deep rather than shallow because two modules can legitimately contribute to the same top-level
 * namespace — each writes under keys the other does not — and a shallow
 * assign would let whichever loaded last erase the other's half.
 */
const deepMerge = (
    target: Record<string, unknown>,
    source: Record<string, unknown>
): Record<string, unknown> => {
    // Two objects recurse; anything else (string, array, mismatch) is a leaf the source replaces.
    for (const [key, value] of Object.entries(source)) {
        const existing = target[key];
        target[key] =
            isPlainObject(existing) && isPlainObject(value)
                ? deepMerge({ ...existing }, value)
                : value;
    }
    return target;
};

/**
 * One language's dictionary: the shared keys plus every registered module's contribution, layered
 * on top — so a module CAN shadow a shared key. Nothing does, and
 * `tests/cross-cutting/locale-namespaces.test.ts` fails if one starts.
 *
 * Exported for `GET /locales/:locale`, so that endpoint sees the merged result too.
 *
 * Read from disk once per locale and cached; every caller gets its own copy, so mutating the
 * result (the overrides layer does) never leaks into the next read.
 *
 * @param tag - a language tag; only a tag that names one of our files opens anything
 * @throws {Error} when no shared dictionary file carries that language
 */
export const readLocaleDictionary = (tag: string): Record<string, unknown> => {
    // Files are named by the canonical tag, so `pt-br` reads `pt-BR.json`.
    const locale = canonicalLocale(tag);
    const cached = dictionaryCache.get(locale);
    /**
     * structuredClone: a copy per caller, so one caller's edits cannot reach the shared tree.
     * https://developer.mozilla.org/docs/Web/API/Window/structuredClone
     */
    if (cached) return structuredClone(cached);

    // Shared file first, module contributions layered on top — hence a module CAN shadow a key.
    const merged = readDictionaryFile(LOCALES_DIRECTORY, locale);
    if (!merged) throw new Error(`No dictionary file for the language "${locale}".`);

    // Registration order decides who wins a collision, which is why nothing is allowed to collide.
    for (const directory of localeDirectories) {
        const contribution = readDictionaryFile(directory, locale);
        if (contribution) deepMerge(merged, contribution);
    }

    dictionaryCache.set(locale, merged);
    return structuredClone(merged);
};

/**
 * Every supported dictionary in i18next's `resources` shape, ready for `init()`.
 */
export const loadLocaleResources = (): Resource =>
    Object.fromEntries(
        listSupportedLocales().map((locale) => [
            locale,
            { translation: readLocaleDictionary(locale) }
        ])
    );
