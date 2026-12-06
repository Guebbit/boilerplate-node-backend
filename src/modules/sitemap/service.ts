/**
 * @module
 * The sitemap's reads: which files exist, and what each lists. One `<url>` per language per page,
 * each carrying the alternates for every language and `x-default` (Google's sitemap form for
 * localised pages), so a crawler learns the translations from the sitemap alone.
 *
 * What a file lists comes from the modules' own sources (`AppModule.sitemapSources`), so this
 * module imports none of them. Nothing is stored: every call reads the live sources, which is why
 * the HTTP side may cache.
 *
 * @see docs/modules/sitemap.md#the-files
 */

import type { SitemapItemLoose } from 'sitemap';
import { siteConfig } from '@infrastructure/http/config';
import { getDefaultLocale, listServedLocales } from '@infrastructure/i18n';
import type { SitemapSource } from '@kernel/registry';
import { sitemapConfig } from './config';

/** The languages a page is offered in, and the one `x-default` points at. */
interface Languages {
    /** Every served language tag, in alphabetical order. */
    tags: string[];
    /** The tag `x-default` points at: the default language when it is served, else the first served one. */
    fallback: string;
}

/**
 * The languages the API answers in right now: the same list language negotiation uses, so the
 * sitemap needs no `locales` module: a deployment without one serves the deployed dictionaries
 * plus the fallback language. `x-default` is the default language while it is served, otherwise
 * the first served one: a hreflang target must be a page the same sitemap lists.
 */
const servedLanguages = (): Languages => {
    const tags = listServedLocales().toSorted();
    const fallback = getDefaultLocale();
    return { tags, fallback: tags.includes(fallback) ? fallback : tags[0] };
};

/**
 * A page of the paired frontend: its origin, the language segment and the path. Not
 * `frontendLink`, which swaps a language the API does not serve with the fallback — here a
 * registered language must keep its own address.
 *
 * @param language - the language tag
 * @param path - the page's path under the language; `''` is the home page
 */
const pageAddress = (language: string, path: string): string =>
    `${siteConfig().NODE_FRONTEND_URL}/${language}${path === '' ? '' : `/${path}`}`;

/**
 * One entry per language for a page, each with the alternates for all of them.
 *
 * @param languages - the languages to list
 * @param path - the page's path under the language
 * @param lastmod - when the page's content last changed, when that is known
 */
const entriesFor = (languages: Languages, path: string, lastmod?: Date): SitemapItemLoose[] => {
    const links = [
        ...languages.tags.map((tag) => ({ lang: tag, url: pageAddress(tag, path) })),
        { lang: 'x-default', url: pageAddress(languages.fallback, path) }
    ];
    return languages.tags.map((tag) => ({
        url: pageAddress(tag, path),
        links,
        ...(lastmod ? { lastmod: lastmod.toISOString() } : {})
    }));
};

/**
 * How many pages one file holds: the URL ceiling shared out over the languages, so a file never
 * passes it however many languages the deployment offers.
 *
 * @param languageCount - how many languages each page is listed in
 */
const pagesPerFile = (languageCount: number): number =>
    Math.max(1, Math.floor(sitemapConfig().NODE_SITEMAP_URL_LIMIT / languageCount));

/** The sources of every enabled module, by name; set once every module is known. */
let sources: Readonly<Record<string, SitemapSource | undefined>> = {};

/** The sitemap files, by what they list. */
export const sitemapService = {
    /**
     * Declare the sources, replacing any previous ones. Called once at boot, when every module is
     * known; tests call it again to install a fixture.
     *
     * @param registry - the modules' sources, by name (`resolveSitemapSources`)
     */
    setSources: (registry: Readonly<Record<string, SitemapSource | undefined>>): void => {
        sources = registry;
    },

    /**
     * The addresses of every file the index lists: one per run of each source, sources in
     * alphabetical order, a source with no pages left out. Absolute, on this API's own origin.
     */
    listFiles: async (): Promise<string[]> => {
        const size = pagesPerFile(servedLanguages().tags.length);
        const origin = siteConfig().NODE_URL.replace(/\/+$/, '');
        const named = Object.entries(sources)
            .toSorted(([first], [second]) => first.localeCompare(second))
            .flatMap(([name, source]) => (source === undefined ? [] : [{ name, source }]));
        const totals = await Promise.all(named.map(({ source }) => source.count()));
        return named.flatMap(({ name }, position) =>
            Array.from(
                { length: Math.ceil(totals[position] / size) },
                (_, index) => `${origin}/sitemap/${name}-${String(index + 1)}.xml`
            )
        );
    },

    /**
     * One run of one source, once per language, each page with the alternates for all of them.
     *
     * @param name - which source: the part of the address before the hyphen
     * @param page - 1-based file number
     * @returns the entries, or `null` when there is no such source or the source has no such file
     */
    listSource: async (name: string, page: number): Promise<SitemapItemLoose[] | null> => {
        // A name is attacker-typed: only an own key is a source, never `constructor`.
        const source = Object.hasOwn(sources, name) ? sources[name] : undefined;
        if (source === undefined) return null;

        const languages = servedLanguages();
        const size = pagesPerFile(languages.tags.length);
        /**
         * A page past the last never reaches the source's page query: its `skip` stays bounded by
         * what the source holds, not by what the caller typed.
         */
        const total = await source.count();
        if (page > Math.ceil(total / size)) return null;

        const pages = await source.page(page, size);
        if (pages.length === 0) return null;

        return pages.flatMap(({ path, lastmod }) => entriesFor(languages, path, lastmod));
    }
};
