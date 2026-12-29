/**
 * @module
 * The module catalogue: every module's place in the docs, derived from what it says about itself.
 *
 * Feeds three readers: the module map and the "Every module" section of `docs/modules/start.md`,
 * and the `/modules/` sidebar in `docs/.vitepress/config.mts`. The last two group by its `tier:`
 * tag in `module.yaml` (core first, then the demo shop), so a new module appears there by declaring
 * its tier and a summary; the map places it by its optional `floor:`.
 *
 * Pure apart from {@link readCatalog}, the one disk read, so a test can drive the rest with a
 * virtual module list.
 *
 * @see docs/modules/start.md#every-module
 * @see docs/understand/strategic-ddd.md#4a-core-and-shop
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
    readAllModuleDescriptors,
    tierOf,
    type Floor,
    type ModuleDescriptor,
    type Tier
} from './module-descriptor';

/** A deeper page of one module's own, e.g. `cart-checkout.md` under `cart`. */
export interface CatalogPage {
    /** The page's file stem, which is also its URL under `/modules/`. */
    stem: string;
    /** What the sidebar calls it: the page's own first heading. */
    title: string;
}

/** One module, as the docs list it. */
export interface CatalogEntry {
    /** The module's folder name. */
    name: string;
    /** Its tier. */
    tier: Tier;
    /** Its DDD subdomain class. */
    subdomain: ModuleDescriptor['subdomain'];
    /** Its floor on the module map, when it names one. */
    floor?: Floor;
    /** One line on what it does. */
    summary: string;
    /** Deeper pages, named `<module>-<topic>.md`, in file order. */
    pages: CatalogPage[];
}

/** The tiers in the order the docs present them, with what each heading says. */
const TIER_HEADINGS: readonly {
    tier: Tier;
    heading: string;
    blurb: string;
}[] = [
    {
        tier: 'empty',
        heading: 'Empty',
        blurb: 'Only on the empty tier: stand-ins a higher tier replaces.'
    },
    {
        tier: 'core',
        heading: 'Core',
        blurb: 'Ships with every deployment, whatever the project becomes.'
    },
    {
        tier: 'shop',
        heading: 'Demo shop',
        blurb: 'The pet-supply e-commerce domain this boilerplate demos itself with, and the staff-work and notification modules that serve it. Nothing in the core may depend on it, and the core tiers carry none of it.'
    }
];

/** First `# ` heading of a Markdown file, falling back to the file stem. */
const titleOf = (file: string, fallback: string): string =>
    /^# (.+)$/m.exec(readFileSync(file, 'utf8'))?.[1] ?? fallback;

/**
 * The module a page belongs to: the LONGEST module name the stem starts with, so
 * `shop-tasks-notices` is `shop-tasks`'s and not `shop`'s.
 * @param stem - a page's file stem
 * @param names - every module name
 * @returns the owning module, or `undefined` for a module's own page or an unrelated one
 */
export const pageOwner = (stem: string, names: ReadonlySet<string>): string | undefined => {
    if (names.has(stem)) return undefined;
    return [...names]
        .filter((name) => stem.startsWith(`${name}-`))
        .toSorted((a, b) => b.length - a.length)[0];
};

/**
 * Every module's catalogue entry, read off `module.yaml` and the pages beside it.
 *
 * A page is a deeper page of module `m` when it is named `m-<topic>.md` and is not itself a
 * module's page (`api-keys.md` belongs to `api-keys`, not to a module called `api`).
 *
 * @param modulesRoot - the `src/modules` directory
 * @param pagesRoot - the `docs/modules` directory
 * @returns one entry per module, alphabetical
 */
export const readCatalog = (modulesRoot: string, pagesRoot: string): CatalogEntry[] => {
    const descriptors = readAllModuleDescriptors(modulesRoot);
    const names = new Set(Object.keys(descriptors));
    const stems = existsSync(pagesRoot)
        ? readdirSync(pagesRoot)
              .filter((file) => file.endsWith('.md'))
              .map((file) => file.slice(0, -'.md'.length))
              .toSorted()
        : [];

    return Object.entries(descriptors).map(([name, descriptor]) => ({
        name,
        tier: tierOf(descriptor),
        subdomain: descriptor.subdomain,
        floor: descriptor.floor,
        summary: descriptor.summary,
        pages: stems
            .filter((stem) => pageOwner(stem, names) === name)
            .map((stem) => ({ stem, title: titleOf(path.join(pagesRoot, `${stem}.md`), stem) }))
    }));
};

/** The entries of one tier, alphabetical. */
const inTier = (entries: readonly CatalogEntry[], tier: Tier): CatalogEntry[] =>
    entries.filter((entry) => entry.tier === tier).toSorted((a, b) => a.name.localeCompare(b.name));

/** One module as a bullet: link, summary, and its deeper pages. */
const bullet = (entry: CatalogEntry): string => {
    const deeper =
        entry.pages.length > 0
            ? ` Deeper: ${entry.pages.map((page) => `[${page.title}](./${page.stem}.md)`).join(', ')}.`
            : '';
    return `- [\`${entry.name}\`](./${entry.name}.md) — ${entry.summary}${deeper}`;
};

/**
 * The Markdown for the "Every module" block of `docs/modules/start.md`: one section per tier,
 * one bullet per module.
 * @param entries - the whole catalogue
 * @returns Markdown, no surrounding markers
 */
export const renderModuleList = (entries: readonly CatalogEntry[]): string =>
    TIER_HEADINGS.flatMap(({ tier, heading, blurb }) => {
        const members = inTier(entries, tier);
        if (members.length === 0) return [];
        return [`### ${heading}`, '', blurb, '', ...members.map((entry) => bullet(entry)), ''];
    })
        .join('\n')
        .trimEnd();

/** One item of a VitePress sidebar group. */
export interface SidebarItem {
    /** The label shown in the sidebar. */
    text: string;
    /** The page the item opens. */
    link: string;
    /** Child items, when the entry is a sub-group. */
    items?: SidebarItem[];
}

/** One VitePress sidebar section. */
export interface SidebarSection {
    /** The section's heading in the sidebar. */
    text: string;
    /** Whether the section starts closed. */
    collapsed?: boolean;
    /** The section's entries. */
    items: SidebarItem[];
}

/**
 * The `/modules/` sidebar: the overview, then one section per tier with a module and its deeper
 * pages per item.
 * @param entries - the whole catalogue
 */
export const moduleSidebar = (entries: readonly CatalogEntry[]): SidebarSection[] => [
    { text: 'Overview', items: [{ text: 'The whole map', link: '/modules/start' }] },
    ...TIER_HEADINGS.flatMap(({ tier, heading }) => {
        const members = inTier(entries, tier);
        if (members.length === 0) return [];
        return [
            {
                text: heading,
                collapsed: false,
                items: members.map((entry) => ({
                    text: entry.name,
                    link: `/modules/${entry.name}`,
                    ...(entry.pages.length > 0
                        ? {
                              items: entry.pages.map((page) => ({
                                  text: page.title,
                                  link: `/modules/${page.stem}`
                              }))
                          }
                        : {})
                }))
            }
        ];
    })
];
