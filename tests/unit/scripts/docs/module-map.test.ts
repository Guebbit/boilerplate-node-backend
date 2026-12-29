import { renderModuleMap } from '../../../../scripts/docs/module-map';
import type { CatalogEntry } from '../../../../scripts/docs/module-catalog';
import { FLOORS, type Floor } from '../../../../scripts/docs/module-descriptor';

/** A catalogue entry on the given floor, or on none. */
const entry = (name: string, floor?: Floor): CatalogEntry => ({
    name,
    floor,
    tier: 'core',
    subdomain: 'generic',
    summary: '',
    pages: []
});

/** Each floor's heading as the list spells it, so a renamed floor breaks no case. */
const HEADINGS = Object.fromEntries(FLOORS.map(({ floor, heading }) => [floor, heading]));

/** Alphabetical, as `readCatalog` hands them over. */
const ENTRIES = [entry('access', 'people'), entry('site', 'platform'), entry('users', 'people')];

/** Two uses that both stay level or go down. */
const EDGES: [string, string][] = [
    ['users', 'access'],
    ['users', 'site']
];

/** The text of each floor row, in page order. */
const floorsOf = (map: string): string[] => map.split('<div class="mm-floor').slice(1);

/** The modules standing in one floor row. */
const modulesIn = (row: string): string[] =>
    [...row.matchAll(/data-module="([^"]+)"/g)].map((match) => match[1]);

describe('renderModuleMap', () => {
    const map = renderModuleMap(ENTRIES, EDGES);

    it('stands each module on its own floor, the top floor first', () => {
        const [top, bottom] = floorsOf(map);

        expect(top).toContain(`<dt>${HEADINGS.people} `);
        expect(modulesIn(top)).toEqual(['access', 'users']);
        expect(bottom).toContain(`<dt>${HEADINGS.platform} `);
        expect(modulesIn(bottom)).toEqual(['site']);
    });

    it('writes both directions of every use on the button, for the click to read', () => {
        expect(map).toContain('data-module="users" data-uses="access site" data-used-by=""');
        expect(map).toContain('data-module="site" data-uses="" data-used-by="users"');
    });

    it('says the subdomain and the number of users to a screen reader', () => {
        expect(map).toContain(', generic subdomain, used by 1');
    });

    it('marks nothing when every use stays on its floor or goes down', () => {
        expect(map).toContain('No module uses a floor above its own.');
        expect(map).not.toContain('mm-up');
    });

    it('marks a use that goes up and names both ends', () => {
        const upward = renderModuleMap(ENTRIES, [['site', 'users']]);

        expect(upward).toContain('class="mm-chip mm-up" data-module="site"');
        expect(upward).toContain('uses a floor above');
        expect(upward).toContain(`site (${HEADINGS.platform}) uses users (${HEADINGS.people}).`);
        expect(upward).not.toContain('No module uses a floor above its own.');
    });

    it('draws a module without a floor on top and judges none of its uses', () => {
        const unplaced = renderModuleMap(
            [...ENTRIES, entry('widgets')],
            [
                ['site', 'widgets'],
                ['widgets', 'users']
            ]
        );
        const [first] = floorsOf(unplaced);

        expect(first).toContain('No floor yet');
        expect(modulesIn(first)).toEqual(['widgets']);
        expect(unplaced).not.toContain('mm-up');
        expect(map).not.toContain('No floor yet');
    });

    it('leaves out a floor nobody stands on', () => {
        expect(renderModuleMap([entry('site', 'platform')], [])).not.toContain(HEADINGS.people);
    });

    it('has no blank line inside the HTML, which would end the block for Markdown', () => {
        expect(map).toContain('</ModuleMap>');
        expect(map.slice(0, map.indexOf('</ModuleMap>'))).not.toMatch(/\n\s*\n/);
    });

    it('keeps the table of reaches under the map', () => {
        expect(map).toContain('| `users` | access, site | — |');
    });
});
