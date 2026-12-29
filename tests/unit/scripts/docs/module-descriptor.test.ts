// citation-fixture: the docs/… strings in this file are checker inputs, not citations
import { moduleDescriptorSchema, tierOf } from '../../../../scripts/docs/module-descriptor';

/** The smallest descriptor the schema accepts. */
const MINIMAL = { summary: 'A thing.', subdomain: 'generic', dependsOn: [], tags: ['tier:core'] };

describe('moduleDescriptorSchema', () => {
    it('accepts the minimal descriptor, with the optional declarations absent', () => {
        expect(moduleDescriptorSchema.parse(MINIMAL)).toEqual(MINIMAL);
    });

    it('requires a summary, because the docs list is generated from it', () => {
        const { summary: _summary, ...withoutSummary } = MINIMAL;

        expect(moduleDescriptorSchema.safeParse(withoutSummary).success).toBe(false);
    });

    it('accepts free-form tags beside the tier and refuses a non-string tag', () => {
        const tags = ['tier:shop', 'money'];

        expect(moduleDescriptorSchema.parse({ ...MINIMAL, tags }).tags).toEqual(tags);
        expect(
            moduleDescriptorSchema.safeParse({ ...MINIMAL, tags: ['tier:core', 1] }).success
        ).toBe(false);
    });

    it.each(['tier:empty', 'tier:core', 'tier:shop'])('accepts %s as the one tier', (tier) => {
        expect(moduleDescriptorSchema.safeParse({ ...MINIMAL, tags: [tier] }).success).toBe(true);
    });

    it.each([
        ['no tier tag', ['money']],
        ['two tier tags', ['tier:core', 'tier:shop']],
        ['the same tier twice', ['tier:core', 'tier:core']],
        ['an unknown tier', ['tier:warm']],
        ['no tags at all', []]
    ])("refuses %s, so the core/shop wall always knows a module's side", (_name, tags) => {
        expect(moduleDescriptorSchema.safeParse({ ...MINIMAL, tags }).success).toBe(false);
    });

    it.each(['people', 'platform'])('accepts %s as a floor', (floor) => {
        expect(moduleDescriptorSchema.safeParse({ ...MINIMAL, floor }).success).toBe(true);
    });

    it('refuses a floor it does not know, so a misspelt one is not drawn as missing', () => {
        expect(moduleDescriptorSchema.safeParse({ ...MINIMAL, floor: 'cellar' }).success).toBe(
            false
        );
    });

    it('reads the tier off the tags', () => {
        expect(tierOf({ tags: ['money', 'tier:shop'] })).toBe('shop');
    });

    it('refuses a key it does not know, so a typo is not silently ignored', () => {
        expect(moduleDescriptorSchema.safeParse({ ...MINIMAL, noSummary: 'x' }).success).toBe(
            false
        );
    });
});
