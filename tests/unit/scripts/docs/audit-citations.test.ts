/**
 * `scripts/docs/audit-citations.ts` — the paths the audit skills and registries cite, resolved
 * against the tier that carries them.
 *
 * Markdown:  inline code spans only; a fenced block is a sample.
 * YAML:      every token; `evidence.frontend` resolves in the paired frontend.
 * Skipped:   a bare name, a glob, a URL, and a path under a module this tier lacks on a line
 *            that says "on a tier that has the `<module>` module".
 *            The tier-parity registry, which names the other tiers' files on purpose.
 */
import { belowAuditFloor, deadAuditCitations } from '../../../../scripts/docs/audit-citations';

/** A tier that carries `src/kernel/registry.ts` and the `notes` module, with a frontend that has an app entry. */
const context = {
    aliases: [{ prefix: '@modules/', target: 'src/modules/' }],
    roots: new Set(['src', 'docs']),
    own: new Set([
        'src/kernel/registry.ts',
        'kernel/registry.ts',
        'registry.ts',
        'src/modules/notes',
        'modules/notes',
        'notes',
        'src/modules/notes/model.ts',
        'notes/model.ts',
        'model.ts'
    ]),
    peer: new Set(['src/app/main.ts', 'app/main.ts', 'main.ts']),
    peerDirectory: 'boilerplate-vue-frontend'
};

describe('deadAuditCitations', () => {
    it('expands a brace set and checks each spelling', () => {
        const text = 'The `src/kernel/{registry,gone}.ts` files.';

        expect(deadAuditCitations([{ path: 'a.md', text }], context)).toEqual({
            citations: 2,
            dead: ['a.md: src/kernel/gone.ts']
        });
    });

    it('does not read the tier-parity registry, which names files of the other tiers', () => {
        const text = '- path: src/modules/orders/model.ts';

        expect(
            deadAuditCitations(
                [{ path: 'scripts/audit/tier-parity/tier-parity.yaml', text }],
                context
            )
        ).toEqual({ citations: 0, dead: [] });
    });

    describe('markdown', () => {
        it('counts a live path and reports a dead one, with the file that cites it', () => {
            const text = 'See `src/kernel/registry.ts` and `src/modules/orders/model.ts`.';

            expect(
                deadAuditCitations([{ path: 'scripts/audit/x/SKILL.md', text }], context)
            ).toEqual({
                citations: 2,
                dead: ['scripts/audit/x/SKILL.md: src/modules/orders/model.ts']
            });
        });

        it('resolves by suffix, as a docs page does', () => {
            const text = 'The `notes/model.ts` file.';

            expect(deadAuditCitations([{ path: 'a.md', text }], context).dead).toEqual([]);
        });

        it('reads inline code spans only, and not a fenced block', () => {
            const text = [
                'src/modules/orders/model.ts in prose',
                '```bash',
                '`src/modules/orders/model.ts`',
                '```'
            ].join('\n');

            expect(deadAuditCitations([{ path: 'a.md', text }], context)).toEqual({
                citations: 0,
                dead: []
            });
        });

        it.each([
            ['a bare name', '`orders.ts`'],
            ['a glob', '`src/modules/*/model.ts`'],
            ['a URL', '`https://example.com/src/modules/orders/model.ts`'],
            ['an HTTP route', '`/orders/model.ts`'],
            ['a flag', '`--src/orders.ts`']
        ])('claims nothing from %s', (_name, text) => {
            expect(deadAuditCitations([{ path: 'a.md', text }], context).citations).toBe(0);
        });

        it('checks the file of a `path:line` or `path#anchor` locator', () => {
            const text = '`src/kernel/registry.ts:42` and `src/modules/orders/model.ts#top`';

            expect(deadAuditCitations([{ path: 'a.md', text }], context).dead).toEqual([
                'a.md: src/modules/orders/model.ts'
            ]);
        });

        it('resolves a path spelled with the frontend directory over there', () => {
            const text =
                '`boilerplate-vue-frontend/src/app/main.ts` `boilerplate-vue-frontend/src/app/gone.ts`';

            expect(deadAuditCitations([{ path: 'a.md', text }], context).dead).toEqual([
                'a.md: frontend src/app/gone.ts'
            ]);
        });

        it('skips a frontend-directory path when there is no frontend checkout', () => {
            const text = '`boilerplate-vue-frontend/src/app/gone.ts`';

            expect(
                deadAuditCitations([{ path: 'a.md', text }], { ...context, peer: undefined })
            ).toEqual({ citations: 1, dead: [] });
        });
    });

    describe('yaml', () => {
        const yaml = [
            'rules:',
            '    - id: a',
            '      evidence:',
            '          backend:',
            '              - src/kernel/registry.ts (a note) and src/modules/orders/model.ts',
            '          frontend:',
            '              - src/app/main.ts, src/app/gone.ts',
            '      references:',
            '          - src/modules/orders/after.ts'
        ].join('\n');

        it('reads every token, and resolves a `frontend:` block in the paired frontend', () => {
            expect(deadAuditCitations([{ path: 'r.yaml', text: yaml }], context).dead).toEqual([
                'r.yaml: src/modules/orders/model.ts',
                'r.yaml: frontend src/app/gone.ts',
                'r.yaml: src/modules/orders/after.ts'
            ]);
        });

        it('leaves the frontend block unchecked without a frontend checkout, and the rest as before', () => {
            expect(
                deadAuditCitations([{ path: 'r.yaml', text: yaml }], {
                    ...context,
                    peer: undefined
                }).dead
            ).toEqual([
                'r.yaml: src/modules/orders/model.ts',
                'r.yaml: src/modules/orders/after.ts'
            ]);
        });
    });

    describe('a module this tier lacks', () => {
        const orders = 'src/modules/orders/model.ts';

        it('skips its path when the line says "on a tier that has the `orders` module"', () => {
            const text = `On a tier that has the \`orders\` module, \`${orders}\` holds the state.`;

            expect(deadAuditCitations([{ path: 'a.md', text }], context)).toEqual({
                citations: 1,
                dead: []
            });
        });

        it('skips it in a YAML comment, where the backticks are left out', () => {
            const text = `- ${orders} # on a tier that has the orders module`;

            expect(deadAuditCitations([{ path: 'r.yaml', text }], context).dead).toEqual([]);
        });

        it('reports the same path when the line does not say so', () => {
            const text = `\`${orders}\` holds the state.`;

            expect(deadAuditCitations([{ path: 'a.md', text }], context).dead).toEqual([
                `a.md: ${orders}`
            ]);
        });

        it('reports it when the line names another module', () => {
            const text = `On a tier that has the \`cart\` module, \`${orders}\`.`;

            expect(deadAuditCitations([{ path: 'a.md', text }], context).dead).toEqual([
                `a.md: ${orders}`
            ]);
        });

        it('still checks a path under a module this tier HAS, with the phrase on the line', () => {
            const text = 'On a tier that has the `notes` module, `src/modules/notes/gone.ts`.';

            expect(deadAuditCitations([{ path: 'a.md', text }], context).dead).toEqual([
                'a.md: src/modules/notes/gone.ts'
            ]);
        });

        it('looks for a frontend module in the frontend', () => {
            const text =
                '- src/modules/orders/views/Cart.vue # on a tier that has the orders module';
            const withOrders = {
                ...context,
                peer: new Set([...context.peer, 'src/modules/orders'])
            };

            expect(
                deadAuditCitations([{ path: 'r.yaml', text: `frontend:\n    ${text}` }], withOrders)
                    .dead
            ).toEqual(['r.yaml: frontend src/modules/orders/views/Cart.vue']);
            expect(
                deadAuditCitations([{ path: 'r.yaml', text: `frontend:\n    ${text}` }], context)
                    .dead
            ).toEqual([]);
        });
    });

    describe('belowAuditFloor', () => {
        it('refuses a sweep that read no audit file or found no citation', () => {
            expect(belowAuditFloor(0, 0)).toBe(true);
            expect(belowAuditFloor(19, 0)).toBe(true);
            expect(belowAuditFloor(0, 559)).toBe(true);
        });

        it('passes what the smallest tier holds', () => {
            expect(belowAuditFloor(19, 559)).toBe(false);
        });
    });

    it('counts no citations in no files, which is what the floor in the sweep refuses', () => {
        expect(deadAuditCitations([], context)).toEqual({ citations: 0, dead: [] });
    });
});
