import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assembleAuthorizationKeys } from '../../../../scripts/contracts/authorization-assembly';

/** A root file with the three markers, in the order the real one has them. */
const ROOT = `version: 1

actions:
    - read
# %AUTHORIZATION_ACTIONS%

implies: {}

# %AUTHORIZATION_RULES%

# %AUTHORIZATION_SETS%

# the end
`;

/** The kernel fragment: one rule, no verbs of its own. */
const CORE = `rules:
    - action: read
      subject: Translation
      module: core
      scope: platform
      description: Read translations.
`;

/**
 * One module's `authorization.yaml`.
 * @param module - the module's name, which every rule must repeat
 * @param actions - the text of its `actions:` block; none for a module with no verb of its own
 */
const fragment = (module: string, actions = ''): string =>
    `${actions === '' ? '' : `actions:\n${actions}\n\n`}rules:
    - action: read
      subject: ${module}
      module: ${module}
      scope: tenant
      description: Read ${module}.

sets:
    - name: ${module}Read
      module: ${module}
      description: Read ${module}.
      rules:
          - read:${module}
`;

describe('assembleAuthorizationKeys', () => {
    let scratch: string;

    /** Build the scratch tree: the root, the kernel fragment, and each named module's fragment. */
    const assemble = (modules: Record<string, string>, root = ROOT, preferred: string[] = []) => {
        const modulesRoot = path.join(scratch, 'modules');
        for (const [name, text] of Object.entries(modules)) {
            mkdirSync(path.join(modulesRoot, name), { recursive: true });
            writeFileSync(path.join(modulesRoot, name, 'authorization.yaml'), text);
        }
        writeFileSync(path.join(scratch, 'root.yaml'), root);
        writeFileSync(path.join(scratch, 'kernel.yaml'), CORE);
        return assembleAuthorizationKeys({
            rootFile: path.join(scratch, 'root.yaml'),
            kernelFile: path.join(scratch, 'kernel.yaml'),
            modulesRoot,
            preferred
        });
    };

    beforeEach(() => {
        scratch = mkdtempSync(path.join(os.tmpdir(), 'authorization-bundle-'));
    });

    afterEach(() => {
        rmSync(scratch, { recursive: true, force: true });
    });

    it('splices each fragment’s verbs, with their reasons, after the root’s own, in section order', () => {
        const output = assemble(
            {
                alpha: fragment('alpha', '    # alpha reason\n    - sweep'),
                beta: fragment('beta', '    # beta one\n    - start\n    # beta two\n    - receive')
            },
            ROOT,
            ['beta', 'alpha']
        );

        expect(output).toContain(
            'actions:\n    - read\n' +
                '    # beta one\n    - start\n    # beta two\n    - receive\n' +
                '    # alpha reason\n    - sweep\n\nimplies: {}'
        );
        expect(output).not.toContain('%AUTHORIZATION');
    });

    it('keeps a verb two fragments declare with the same reason once', () => {
        const same = '    # shared reason\n    - sweep';

        const output = assemble({ alpha: fragment('alpha', same), beta: fragment('beta', same) });

        expect(output.match(/- sweep/g)).toHaveLength(1);
    });

    it('refuses a verb two fragments declare with different reasons, naming both files', () => {
        expect(() =>
            assemble({
                alpha: fragment('alpha', '    # one reason\n    - sweep'),
                beta: fragment('beta', '    # another reason\n    - sweep')
            })
        ).toThrow(/`sweep` is declared with different reasons in .*alpha.* and .*beta/);
    });

    it('assembles a fragment with no `actions:` block, and a root with no module verbs', () => {
        const output = assemble({ alpha: fragment('alpha') });

        expect(output).toContain('actions:\n    - read\n\nimplies: {}');
        expect(output).toContain('rules:\n    - action: read\n      subject: alpha');
    });

    it('refuses a root file without the actions marker', () => {
        expect(() =>
            assemble({ alpha: fragment('alpha') }, ROOT.replace('# %AUTHORIZATION_ACTIONS%\n', ''))
        ).toThrow('missing the # %AUTHORIZATION_ACTIONS% marker');
    });

    it('refuses an `actions:` line that is not a comment or a `- verb` item', () => {
        expect(() => assemble({ alpha: fragment('alpha', '    - sweep # inline reason') })).toThrow(
            /takes one `- verb` item per line/
        );
    });

    it('refuses an `actions:` block placed after `rules:` and `sets:`', () => {
        const late = `${fragment('alpha')}\nactions:\n    # a reason\n    - sweep\n`;

        expect(() => assemble({ alpha: late })).toThrow(/each reason a comment above its verb/);
    });

    it('refuses one verb declared twice in a fragment, even with different reasons', () => {
        const twice = '    # one reason\n    - sweep\n    # another reason\n    - sweep';

        expect(() => assemble({ alpha: fragment('alpha', twice) })).toThrow(
            /each reason a comment above its verb/
        );
    });

    it('refuses a reason with no verb under it', () => {
        expect(() =>
            assemble({ alpha: fragment('alpha', '    - sweep\n    # a reason for nothing') })
        ).toThrow(/each reason a comment above its verb/);
    });
});
