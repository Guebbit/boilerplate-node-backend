/**
 * @module
 * The tests that go with a removed module: every test file that imports one (or says it
 * `requires-module` one, or `requires-any-module` when none is left), directly or through another test file that does — `demo-remove.ts`'s test step.
 *
 * Why a file can be deleted whole: a test that cannot import its subject cannot run, and a test
 * that only borrowed a removed module as sample data (a product to translate, an order to export)
 * lost the thing it was written to exercise. Core tests keep the shop-dependent cases in
 * their own files, so the deletion is exact rather than a loss of the module's other coverage.
 */

import { existsSync, readdirSync, readFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import type { RemovalNote } from './demo-remove-registry';
import { modulesWith } from '../modules-on-disk';

/**
 * Where tests live: the system-level tree, and each surviving module's own `tests/` folder. Also
 * the seed harness and the operator scripts: a strip of the modules they drive (`access`,
 * `account`, `zammad`) leaves them nothing to run against, so they fall out the same way.
 */
const testRoots = (repoRoot: string): string[] => {
    const modulesDirectory = path.join(repoRoot, 'src', 'modules');
    const moduleTests = existsSync(modulesDirectory)
        ? modulesWith(modulesDirectory, 'tests').map((name) =>
              path.join(modulesDirectory, name, 'tests')
          )
        : [];
    return [
        path.join(repoRoot, 'tests'),
        path.join(repoRoot, 'scenarios'),
        path.join(repoRoot, 'scripts', 'ops'),
        path.join(repoRoot, 'scripts', 'db'),
        ...moduleTests
    ].filter((root) => existsSync(root));
};

/**
 * Every `.ts` file under a directory except a generated registry: step three of `demo-remove.ts`
 * rebuilds those from what is left, so their imports are no reason to delete them or what imports them.
 */
const walkTypeScript = (directory: string): string[] =>
    readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) return walkTypeScript(full);
        return entry.name.endsWith('.ts') && !entry.name.endsWith('.generated.ts') ? [full] : [];
    });

/**
 * A specifier written where code writes one, not inside a string: a statement-leading
 * `import`/`export ... from`, or a `jest.mock()`/`import()`/`require()` call. Anchored to the line
 * start (or to a `from` closing a multi-line import) so a fixture that merely QUOTES an import —
 * an ESLint rule's test input, this script's own tests — is not mistaken for one.
 */
const SPECIFIER_PATTERNS: readonly RegExp[] = [
    /^\s*(?:import|export)\b[^"';]+?\bfrom\s+["']([^"']+)["']/gm,
    /^\s*import\s+["']([^"']+)["']/gm,
    /^[^\n"'`]*\b(?:jest\.(?:mock|requireActual|doMock)|import|require)\(\s*["']([^"']+)["']/gm
];

/**
 * A test that needs a module without importing it — it drives the kernel through the shop's
 * subjects and roles, say — says so on a `// requires-module: a, b` line. Deleting a listed module
 * deletes the file, the same as an import would.
 */
const REQUIRES_MODULE = /^\/\/ requires-module:\s*(\S.*)$/gm;

/**
 * A sweep that walks every module has nothing to walk once none is left, and its non-vacuity
 * canary ("it found at least N") fails on purpose. It says so on a `// requires-any-module` line,
 * and is deleted only when the strip leaves no module standing; any other build keeps it running.
 */
const REQUIRES_ANY_MODULE = /^\/\/ requires-any-module\s*$/m;

/**
 * The module names a file declares it requires.
 * @param source - the file's text
 */
const requiredModules = (source: string): string[] =>
    [...source.matchAll(REQUIRES_MODULE)].flatMap((match) =>
        match[1].split(',').map((name) => name.trim())
    );

/**
 * Every module specifier a file names.
 * @param source - the file's text
 */
const specifiersOf = (source: string): string[] =>
    SPECIFIER_PATTERNS.flatMap((pattern) => [...source.matchAll(pattern)].map((match) => match[1]));

/**
 * The absolute path a specifier points at, or `undefined` for a package. Handles the three
 * spellings a test uses for repo code: `@modules/<name>/...`, `@scenarios/...`, `@tests/...` and a relative path.
 * @param specifier - as written in the import
 * @param importer - the absolute path of the file that wrote it
 */
const resolveSpecifier = (
    specifier: string,
    importer: string,
    repoRoot: string
): string | undefined => {
    if (specifier.startsWith('@modules/'))
        return path.join(repoRoot, 'src', 'modules', specifier.slice('@modules/'.length));
    if (specifier.startsWith('@scenarios/'))
        return path.join(repoRoot, 'scenarios', specifier.slice('@scenarios/'.length));
    if (specifier.startsWith('@tests/'))
        return path.join(repoRoot, 'tests', 'support', specifier.slice('@tests/'.length));
    if (specifier.startsWith('.')) return path.resolve(path.dirname(importer), specifier);
    return undefined;
};

/** Whether a resolved path sits inside (or is) one of the removed module folders or deleted files. */
const isGone = (resolved: string, gone: readonly string[]): boolean =>
    gone.some(
        (target) =>
            resolved === target ||
            resolved.startsWith(`${target}${path.sep}`) ||
            resolved.startsWith(`${target}.`)
    );

/**
 * Delete every test that imports a removed module, then every test that imports one of those, until
 * nothing new falls out.
 * @param names - the removed module names (their folders are already deleted)
 * @returns one note per deleted file
 */
export const removeResidueTests = (repoRoot: string, names: readonly string[]): RemovalNote[] => {
    const files = testRoots(repoRoot).flatMap((root) => walkTypeScript(root));
    /**
     * A module's own scenario fixtures (`scenarios/<name>.ts`) and its test doubles
     * (`scenarios/support/doubles/<name>/`) go with it, so a test importing either is as orphaned as
     * one importing the module.
     */
    const gone = names.flatMap((name) => [
        path.join(repoRoot, 'src', 'modules', name),
        path.join(repoRoot, 'scenarios', name),
        path.join(repoRoot, 'scenarios', 'support', 'doubles', name)
    ]);
    const deleted: string[] = [];
    const modulesDirectory = path.join(repoRoot, 'src', 'modules');
    const noModuleLeft =
        !existsSync(modulesDirectory) ||
        readdirSync(modulesDirectory, { withFileTypes: true }).every(
            (entry) => !entry.isDirectory()
        );

    for (let changed = true; changed;) {
        changed = false;
        for (const file of files.filter((candidate) => !deleted.includes(candidate))) {
            const source = readFileSync(file, 'utf8');
            const importsGone = specifiersOf(source).some((specifier) => {
                const resolved = resolveSpecifier(specifier, file, repoRoot);
                return resolved !== undefined && isGone(resolved, gone);
            });
            const requiresGone =
                requiredModules(source).some((name) => names.includes(name)) ||
                (noModuleLeft && REQUIRES_ANY_MODULE.test(source));
            if (!importsGone && !requiresGone) continue;
            deleted.push(file);
            gone.push(file.replace(/\.ts$/, ''));
            changed = true;
        }
    }

    for (const file of deleted) unlinkSync(file);
    return deleted.map((file) => ({
        file: path.relative(repoRoot, file),
        detail: 'deleted — imports or requires a removed module'
    }));
};
