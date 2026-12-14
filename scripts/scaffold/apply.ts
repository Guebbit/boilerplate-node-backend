/**
 * @module
 * The I/O half of the scaffolder: refuse when the module already exists, collect the schema names
 * already taken, then write the planned files. Everything decided lives in
 * the pure files beside it; this one only touches the disk, under a `root` it is given so a test
 * can point it at a scratch directory.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { ScaffoldOptions } from './options';
import { collidingSchemas, planModule, type ScaffoldPlan } from './plan';
import type { FormatText } from './format-text';
import { modulesWith } from '../modules-on-disk';
import { readModuleFragment } from '../contracts/fragments';

/**
 * Every schema name any module's contract fragment declares.
 * @param root - the repo root
 * @returns the names, so a scaffold cannot redeclare one
 */
const takenSchemaNames = (root: string): Set<string> => {
    const modules = path.join(root, 'src/modules');
    const names = modulesWith(modules, 'openapi.yaml').flatMap((folder) =>
        Object.keys(readModuleFragment(modules, folder).components?.schemas ?? {})
    );
    return new Set(names);
};

/**
 * Every request field a dictionary already labels: the shared one and each module's own.
 * @param root - the repo root
 * @returns the field names, so a scaffold labels only what nothing else does
 */
const labelledFields = (root: string): Set<string> => {
    const modules = path.join(root, 'src/modules');
    const dictionaries = [
        path.join(root, 'shared/locales/en.json'),
        ...modulesWith(modules, 'locales/en.json').map((folder) =>
            path.join(modules, folder, 'locales/en.json')
        )
    ];
    return new Set(
        dictionaries.flatMap((file) => {
            // Parsed as the dictionary shape: only `validation.attributes` is read, and it may be absent.
            const { validation } = JSON.parse(readFileSync(file, 'utf8')) as {
                validation?: { attributes?: Record<string, string> };
            };
            return Object.keys(validation?.attributes ?? {});
        })
    );
};

/**
 * The reasons this scaffold cannot go ahead, or an empty list.
 * @param root - the repo root
 * @param plan - the planned files and names
 * @returns human-readable refusals
 */
export const refusalsFor = (root: string, plan: ScaffoldPlan): string[] => {
    const { names } = plan;
    const problems: string[] = [];

    if (existsSync(path.join(root, 'src/modules', names.kebab)))
        problems.push(`src/modules/${names.kebab}/ already exists.`);
    if (existsSync(path.join(root, 'docs/modules', `${names.kebab}.md`)))
        problems.push(`docs/modules/${names.kebab}.md already exists.`);

    const clash = collidingSchemas(names, takenSchemaNames(root));
    if (clash.length > 0)
        problems.push(
            `Schema name(s) ${clash.join(', ')} already exist in another module's contract. ` +
                'Pass --entity <Name> to pick a different record type name.'
        );

    return problems;
};

/**
 * Write one planned file, creating its folder.
 * @param root - the repo root
 * @param relative - the repo-relative path
 * @param content - the unformatted content
 */
const writePlanned = async (
    root: string,
    relative: string,
    content: string,
    formatText: FormatText
): Promise<void> => {
    const file = path.join(root, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, await formatText(root, file, content));
};

/**
 * Scaffold a module under `root`: refuse first, write nothing on a refusal.
 * @param root - the repo root (a scratch copy in tests)
 * @param options - the parsed options
 * @param formatText - how text is formatted before it is written; required, not defaulted, so this
 *   file never loads Prettier itself and a test passes an identity
 * @returns the plan that was written
 * @throws {Error} when the module cannot be scaffolded, listing every reason
 */
export const applyScaffold = async (
    root: string,
    options: ScaffoldOptions,
    formatText: FormatText
): Promise<ScaffoldPlan> => {
    const plan = planModule(options, labelledFields(root));
    const problems = refusalsFor(root, plan);
    if (problems.length > 0) throw new Error(problems.join('\n'));

    for (const file of plan.files) await writePlanned(root, file.path, file.content, formatText);
    return plan;
};
