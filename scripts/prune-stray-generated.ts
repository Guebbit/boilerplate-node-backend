import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { PERSONA_NAMES_FILE } from './contracts/personas-assembly';
import { SCENARIO_REGISTRY_FILES } from './scaffold/scenario-registry';

/**
 * Top-level `scenarios/*.generated.ts` files this tier's generators write, from their own path
 * constants so a new generator cannot be forgotten here.
 */
const OWNED_SCENARIO_FILES: ReadonlySet<string> = new Set([
    ...SCENARIO_REGISTRY_FILES,
    PERSONA_NAMES_FILE
]);

/**
 * Remove the gitignored `*.generated.ts` files this tier would not write: a module folder without
 * `module.ts`, and a top-level `scenarios/` file no generator owns. A tracked file is never touched.
 * Why: a slot that visited another branch keeps that branch's gitignored output, which breaks tsc.
 *
 * @param repoRoot - the checkout to clean
 * @returns the repo-relative paths removed
 */
export const pruneStrayGenerated = (repoRoot: string): string[] => {
    const modulesRoot = path.join(repoRoot, 'src', 'modules');
    const candidates = [
        ...(existsSync(modulesRoot) ? readdirSync(modulesRoot, { withFileTypes: true }) : [])
            .filter((entry) => entry.isDirectory())
            .filter((entry) => !existsSync(path.join(modulesRoot, entry.name, 'module.ts')))
            .flatMap((entry) =>
                readdirSync(path.join(modulesRoot, entry.name), {
                    recursive: true,
                    encoding: 'utf8'
                })
                    .filter((name) => name.endsWith('.generated.ts'))
                    .map((name) => `src/modules/${entry.name}/${name}`)
            ),
        ...(existsSync(path.join(repoRoot, 'scenarios'))
            ? readdirSync(path.join(repoRoot, 'scenarios'))
                  .filter((name) => name.endsWith('.generated.ts'))
                  .map((name) => `scenarios/${name}`)
                  .filter((file) => !OWNED_SCENARIO_FILES.has(file))
            : [])
    ];
    // `git check-ignore` lists only the ignored paths (exit 1 when none are).
    const ignored = ((): string[] => {
        if (candidates.length === 0) return [];
        try {
            return execFileSync('git', ['check-ignore', '--', ...candidates], {
                cwd: repoRoot,
                encoding: 'utf8',
                // Without git's own variables (a hook sets them), so `repoRoot` is the repository asked.
                env: Object.fromEntries(
                    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))
                )
            })
                .split('\n')
                .filter(Boolean);
        } catch (error: unknown) {
            // Exit 1 means none is ignored; anything else (git missing, not a repo: 128) is a real failure.
            if (error instanceof Error && 'status' in error && error.status === 1) return [];
            throw error;
        }
    })();
    // check-ignore skips a tracked file (without --no-index), so `ignored` never holds one.
    for (const file of ignored) rmSync(path.join(repoRoot, file));
    // A module folder left with no file in it is not a module; the graph steps refuse it.
    for (const entry of existsSync(modulesRoot) ? readdirSync(modulesRoot) : []) {
        const folder = path.join(modulesRoot, entry);
        if (
            !existsSync(path.join(folder, 'module.ts')) &&
            readdirSync(folder, { recursive: true, withFileTypes: true }).every(
                (item) => !item.isFile()
            )
        )
            rmSync(folder, { recursive: true });
    }
    return ignored;
};
