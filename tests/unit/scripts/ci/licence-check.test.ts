/**
 * `scripts/ci/licence-check.ts` — which packages need a look, what counts as shipped, and what a person's
 * decision (a correction, an exception) settles.
 */
import {
    allowFileSchema,
    licenceFindings,
    licenceReport,
    shippedPackages,
    type AllowFile,
    type Lock
} from '../../../../scripts/ci/licence-check';

/** The day the tests run on. */
const TODAY = '2026-12-23';

/** An allow file with the given parts, the rest empty. */
const allowFile = (overrides: Partial<AllowFile> = {}): AllowFile => ({
    allow: ['MIT', 'ISC', 'CC-BY-3.0'],
    corrections: [],
    exceptions: [],
    ...overrides
});

/** A lock of the given entries, beside the root. */
const lockOf = (packages: Lock['packages']): Lock => ({
    packages: { '': { version: '1.0.0' }, ...packages }
});

/** An allow file holding one exception for package `a`, fields overridable. */
const exception = (overrides: Partial<AllowFile['exceptions'][number]> = {}) =>
    allowFile({
        exceptions: [
            {
                package: 'a',
                licence: 'OFL-1.1',
                reason: 'the font',
                reviewBy: '2027-06-20',
                ...overrides
            }
        ]
    });

/** The names of the packages that need a look. */
const namesOf = (lock: Lock, file: AllowFile) =>
    licenceFindings(lock, file, TODAY).findings.map((item) => item.name);

describe('licenceFindings', () => {
    it('skips a workspace link, which states no licence of its own', () => {
        const lock = lockOf({ 'node_modules/ours': { link: true, resolved: 'packages/ours' } });
        expect(licenceFindings(lock, allowFile(), TODAY)).toEqual({ findings: [], reviewed: [] });
    });

    it('lists nothing for a licence on the list', () => {
        const lock = lockOf({ 'node_modules/a': { version: '1.0.0', license: 'MIT' } });
        expect(licenceFindings(lock, allowFile(), TODAY)).toEqual({ findings: [], reviewed: [] });
    });

    it('lets "(MIT OR X)" pass on its allowed side, and "A AND B" fail when one side is not allowed', () => {
        const lock = lockOf({
            'node_modules/either': { version: '1.0.0', license: '(MIT OR GPL-2.0-only)' },
            'node_modules/both': { version: '1.0.0', license: '(MIT AND GPL-2.0-only)' }
        });
        expect(namesOf(lock, allowFile())).toEqual(['both']);
    });

    it('reports a string that is no SPDX expression instead of throwing', () => {
        const lock = lockOf({ 'node_modules/a': { version: '1.0.0', license: 'AGPLv3.0' } });
        expect(licenceFindings(lock, allowFile(), TODAY).findings).toEqual([
            {
                name: 'a',
                version: '1.0.0',
                licence: 'AGPLv3.0',
                shipped: true,
                why: 'not on the list'
            }
        ]);
    });

    it('reports a package that states no licence, unless a correction names it', () => {
        const lock = lockOf({ 'node_modules/a': { version: '1.0.0' } });
        expect(licenceFindings(lock, allowFile(), TODAY).findings[0]?.why).toBe('no licence field');
        const corrected = allowFile({
            corrections: [
                { package: 'a', licence: 'MIT', source: 'LICENSE', checked: '2026-12-20' }
            ]
        });
        const result = licenceFindings(lock, corrected, TODAY);
        expect(result.findings).toEqual([]);
        expect(result.reviewed).toHaveLength(1);
    });

    it('applies a correction only while the field is missing', () => {
        const lock = lockOf({ 'node_modules/a': { version: '1.0.0', license: 'X' } });
        const corrected = allowFile({
            corrections: [
                { package: 'a', licence: 'MIT', source: 'LICENSE', checked: '2026-12-20' }
            ]
        });
        expect(namesOf(lock, corrected)).toEqual(['a']);
    });

    describe('exceptions', () => {
        const lock = lockOf({ 'node_modules/a': { version: '1.0.0', license: 'OFL-1.1' } });

        it('reviews a package while its date has not passed, today included', () => {
            expect(licenceFindings(lock, exception(), TODAY).reviewed).toHaveLength(1);
            expect(namesOf(lock, exception({ reviewBy: TODAY }))).toEqual([]);
        });

        it('turns into a finding once its date has passed', () => {
            expect(
                licenceFindings(lock, exception({ reviewBy: '2026-12-22' }), TODAY).findings[0]?.why
            ).toBe('review date passed (2026-12-22)');
        });

        it('does not cover the same package under another licence string', () => {
            expect(namesOf(lock, exception({ licence: 'OFL-1.0' }))).toEqual(['a']);
        });
    });
});

describe('shippedPackages', () => {
    it('counts a dev package reached through mermaid as shipped, and leaves a plain dev one out', () => {
        const lock = lockOf({
            'node_modules/mermaid': { version: '1.0.0', dev: true, dependencies: { helper: '^1' } },
            'node_modules/helper': { version: '1.0.0', dev: true },
            'node_modules/lint-tool': { version: '1.0.0', dev: true }
        });
        const shipped = shippedPackages(lock);
        expect(shipped.has('node_modules/helper')).toBe(true);
        expect(shipped.has('node_modules/lint-tool')).toBe(false);
    });

    it('resolves a dependency to the nearest copy, as Node does', () => {
        const lock = lockOf({
            'node_modules/mermaid': { version: '1.0.0', dev: true, dependencies: { helper: '^2' } },
            'node_modules/mermaid/node_modules/helper': { version: '2.0.0', dev: true },
            'node_modules/helper': { version: '1.0.0', dev: true }
        });
        const shipped = shippedPackages(lock);
        expect(shipped.has('node_modules/mermaid/node_modules/helper')).toBe(true);
        expect(shipped.has('node_modules/helper')).toBe(false);
    });

    it('falls back to the parent folders when the nested folder has no copy', () => {
        const lock = lockOf({
            'node_modules/vitepress': {
                version: '1.0.0',
                dev: true,
                optionalDependencies: { mid: '^1' }
            },
            'node_modules/mid': { version: '1.0.0', dev: true, dependencies: { leaf: '^1' } },
            'node_modules/mid/node_modules/other': { version: '1.0.0', dev: true },
            'node_modules/leaf': { version: '1.0.0', dev: true }
        });
        const shipped = shippedPackages(lock);
        expect(shipped.has('node_modules/leaf')).toBe(true);
        expect(shipped.has('node_modules/mid/node_modules/other')).toBe(false);
    });

    it('marks a finding as development only when nothing shipped reaches it', () => {
        const lock = lockOf({ 'node_modules/tool': { version: '1.0.0', dev: true } });
        expect(licenceFindings(lock, allowFile(), TODAY).findings[0]?.shipped).toBe(false);
    });
});

describe('licenceReport', () => {
    it('says "Nothing to review." and folds what was reviewed', () => {
        const lock = lockOf({ 'node_modules/a': { version: '1.0.0' } });
        const corrected = allowFile({
            corrections: [
                { package: 'a', licence: 'MIT', source: 'LICENSE', checked: '2026-12-20' }
            ]
        });
        const report = licenceReport(licenceFindings(lock, corrected, TODAY));
        expect(report).toContain('Nothing to review.');
        expect(report).toContain('<summary>Already reviewed</summary>');
    });

    it('splits what we ship from development only', () => {
        const lock = lockOf({
            'node_modules/a': { version: '1.0.0' },
            'node_modules/b': { version: '1.0.0', dev: true }
        });
        const report = licenceReport(licenceFindings(lock, allowFile(), TODAY));
        expect(report).toMatch(
            /### In what we ship[\s\S]*\| a \|[\s\S]*### Development only[\s\S]*\| b \|/
        );
    });
});

describe('allowFileSchema', () => {
    it('refuses an unknown key', () => {
        expect(
            allowFileSchema.safeParse({ allow: [], corrections: [], exceptions: [], extra: 1 })
                .success
        ).toBe(false);
        expect(
            allowFileSchema.safeParse({ allow: [], corrections: [], exceptions: [] }).success
        ).toBe(true);
    });
});
