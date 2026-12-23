#!/usr/bin/env tsx
/**
 * Every workflow and composite action parsed with GitHub's own parser, and one Dependabot rule no
 * parser or schema knows — `npm run check:workflows`.
 *
 * YAML that is valid but not a valid workflow (an expression naming a context the place does not
 * have, a misspelt key) only fails on GitHub, after the push. This fails it in the commit check.
 *
 * `.mts`, not `.ts`: the parser is ES-module only and this repo's `.ts` files run as CommonJS.
 * https://github.com/actions/languageservices/tree/main/workflow-parser
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NoOperationTraceWriter, parseWorkflow } from '@actions/workflow-parser';
import { parseAction } from '@actions/workflow-parser/actions/index';
import { parse } from 'yaml';
import { z } from 'zod';

/** The repository's `.github` folder; the test names its own as the first argument. */
const GITHUB_DIR = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../../.github'));

/** The parser wants a trace writer; ours writes nothing. */
const trace = new NoOperationTraceWriter();

/** A file of `.github`, named by its repo-relative path. */
const load = (relative: string) => ({
    name: `.github/${relative}`,
    content: readFileSync(path.join(GITHUB_DIR, relative), 'utf8')
});

/** Every composite action's `action.yml`. */
const actions = readdirSync(path.join(GITHUB_DIR, 'actions')).map((folder) =>
    load(`actions/${folder}/action.yml`)
);

/** Every workflow file. */
const workflows = readdirSync(path.join(GITHUB_DIR, 'workflows'))
    .filter((file) => file.endsWith('.yml'))
    .map((file) => load(`workflows/${file}`));

/** The part of `dependabot.yml` the rule below reads. */
const dependabot = z
    .object({ updates: z.array(z.record(z.string(), z.unknown())) })
    .parse(parse(load('dependabot.yml').content));

/**
 * Entries of a multi-ecosystem group that set `commit-message`: GitHub then rejects the whole file.
 * https://docs.github.com/en/code-security/concepts/supply-chain-security/multi-ecosystem-updates
 */
const misplaced = dependabot.updates
    .filter((update) => 'multi-ecosystem-group' in update && 'commit-message' in update)
    .map(
        (update) =>
            `.github/dependabot.yml: the ${String(update['package-ecosystem'])} entry sets \`commit-message\`; only its multi-ecosystem group may.`
    );

/** Every error GitHub's parser reports and every misplaced key, as text. */
const problems = [
    ...[
        ...actions.flatMap((file) => parseAction(file, trace).context.errors.getErrors()),
        ...workflows.flatMap((file) => parseWorkflow(file, trace).context.errors.getErrors())
    ].map((error) => error.message),
    ...misplaced
];

console.log(`Parsed ${String(workflows.length)} workflows and ${String(actions.length)} actions.`);
if (workflows.length === 0 || actions.length === 0) {
    console.error('No workflow or action found: the sweep reads nothing.');
    process.exitCode = 1;
}
if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
}
