/**
 * @module
 * The module map of `docs/modules/start.md`: every module on its floor, then the reach table.
 * Pure, so a test can hold the output to hand-written entries; `generate-module-graph.ts` writes
 * it. The HTML is complete on its own: `ModuleMap.vue` only adds the click.
 *
 * @see docs/modules/start.md#the-map
 */

import type { CatalogEntry } from './module-catalog';
import { FLOORS } from './module-descriptor';

/** The subdomain classes in legend order; the dot's fill, not a colour, tells them apart. */
const SUBDOMAINS = ['core', 'supporting', 'generic'] as const;

/** One module as a button; `disabled` until the page's script can answer a click. */
const chip = (entry: CatalogEntry, uses: string[], usedBy: string[], goesUp: boolean): string => {
    const spoken = [
        `${entry.subdomain} subdomain`,
        `used by ${usedBy.length}`,
        ...(goesUp ? ['uses a floor above'] : [])
    ].join(', ');
    const count = usedBy.length > 0 ? `<small aria-hidden="true">${usedBy.length}</small>` : '';
    return `<button type="button" disabled class="mm-chip${goesUp ? ' mm-up' : ''}" data-module="${entry.name}" data-uses="${uses.join(' ')}" data-used-by="${usedBy.join(' ')}"><i class="mm-dot mm-${entry.subdomain}"></i>${entry.name}<span class="visually-hidden">, ${spoken}</span>${count}</button>`;
};

/**
 * The map and the table under it, as one block without blank lines inside the HTML: a blank line
 * would end it for Markdown.
 * @param entries - the whole catalogue, alphabetical as `readCatalog` gives it
 * @param edges - every import from one module to another
 */
export const renderModuleMap = (
    entries: readonly CatalogEntry[],
    edges: readonly [from: string, to: string][]
): string => {
    const modules = entries.map((entry) => ({
        entry,
        level: FLOORS.findIndex(({ floor }) => floor === entry.floor),
        uses: edges.filter(([from]) => from === entry.name).map(([, to]) => to),
        usedBy: edges.filter(([, to]) => to === entry.name).map(([from]) => from)
    }));
    const levels = new Map(modules.map(({ entry, level }) => [entry.name, level]));
    // Level 0 is the top floor. A module with no floor (-1) is not judged, on either end.
    const upward = edges.filter(([from, to]) => {
        const target = levels.get(to) ?? -1;
        return target !== -1 && (levels.get(from) ?? -1) > target;
    });

    const row = (level: number, heading: string, hint: string): string[] => {
        const members = modules.filter((module) => module.level === level);
        if (members.length === 0) return [];
        return [
            level === -1
                ? '<div class="mm-floor mm-unplaced">'
                : `<div class="mm-floor" style="--mm-level: ${level}">`,
            `<dt>${heading} <small>${hint}</small></dt>`,
            '<dd>',
            ...members.map(({ entry, uses, usedBy }) =>
                chip(
                    entry,
                    uses,
                    usedBy,
                    upward.some(([from]) => from === entry.name)
                )
            ),
            '</dd>',
            '</div>'
        ];
    };
    const named = (name: string): string => `${name} (${FLOORS[levels.get(name) ?? -1].heading})`;

    return [
        '<ModuleMap>',
        '<dl class="mm-floors">',
        ...row(-1, 'No floor yet', 'add a floor line to its module.yaml'),
        ...FLOORS.flatMap(({ heading, hint }, level) => row(level, heading, hint)),
        '</dl>',
        '<p class="mm-key">',
        ...SUBDOMAINS.filter((kind) => entries.some((e) => e.subdomain === kind)).map(
            (kind) => `<span><i class="mm-dot mm-${kind}"></i>${kind} subdomain</span>`
        ),
        '<span>number: how many modules use it</span>',
        '</p>',
        upward.length === 0
            ? '<p class="mm-note">No module uses a floor above its own.</p>'
            : `<p class="mm-note mm-bad"><strong>Goes up:</strong> ${upward.map(([from, to]) => `${named(from)} uses ${named(to)}`).join('; ')}.</p>`,
        '</ModuleMap>',
        '',
        '| | Reaches | Reached by |',
        '| --- | --- | --- |',
        ...modules
            .toSorted((a, b) => b.uses.length + b.usedBy.length - a.uses.length - a.usedBy.length)
            .map(
                ({ entry, uses, usedBy }) =>
                    `| \`${entry.name}\` | ${uses.join(', ') || '—'} | ${usedBy.join(', ') || '—'} |`
            )
    ].join('\n');
};
