#!/usr/bin/env tsx
/**
 * @module
 * The one runner for the one-file operator scripts — `npm run tool -- <name> [args]`
 * (e.g. `npm run tool -- config:check`). With no name it lists the tools there are, each with the
 * first line of its file's header; an unknown name exits non-zero with the same list.
 *
 * A tool is a script that does its work when it is imported and reads its own flags from
 * `process.argv` (`scripts/cli.ts`). This file only names it, drops its own name from `argv` so
 * the tool sees exactly what it saw when it had an `npm run` entry of its own, and imports it.
 *
 * A file the image or checkout does not hold (`scripts/security/*` and `scenarios/` are not
 * shipped) is left off the list, so the list is always what this build can run.
 *
 * @see docs/reference/package-scripts.md#tools
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** Tool name → its file, relative to the repository root. The names are the old `npm run` names. */
const TOOLS: ReadonlyMap<string, string> = new Map([
    ['reencrypt', 'scripts/ops/reencrypt.ts'],
    ['config:check', 'scripts/ops/check-config.ts'],
    ['access:bootstrap', 'scripts/db/bootstrap-access.ts'],
    ['zammad:setup', 'scripts/ops/zammad-setup.ts'],
    ['zammad:replay-erasures', 'scripts/ops/zammad-replay-erasures.ts'],
    ['ops:reapply-erasures', 'scripts/ops/reapply-erasures.ts'],
    ['refresh:breached-passwords', 'scripts/security/refresh-breached-passwords.ts'],
    ['security:zammad-advisories', 'scripts/security/zammad-advisories.ts'],
    ['db:cache:clear', 'scripts/db/cache-clear.ts'],
    ['scenario:images', 'scenarios/tools/generate-seed-images.ts'],
    ['scenario:tls', 'scenarios/tools/generate-webhook-sink-tls.ts']
]);

/** The repository root: this file sits in `scripts/`, one level down. */
const root = path.resolve(__dirname, '..');

/**
 * The first prose line of a file's leading docblock, past a `@module` tag.
 *
 * @param file - absolute path of the tool's file
 * @returns that line, or an empty string when the file opens with no docblock
 */
const summary = (file: string): string => {
    const header = /\/\*\*([\s\S]*?)\*\//.exec(readFileSync(file, 'utf8'))?.[1] ?? '';
    const lines = header.split('\n').map((line) => line.replace(/^\s*\*\s?/, '').trim());
    return lines.find((line) => line !== '' && line !== '@module') ?? '';
};

/** One line per tool this build holds: its name, then its file's summary. */
const listing = (): string =>
    [...TOOLS]
        .filter(([, file]) => existsSync(path.join(root, file)))
        .map(([name, file]) => `  ${name.padEnd(28)} ${summary(path.join(root, file))}`)
        .join('\n');

/** The tool the command line names, if any: the first argument after the script. */
const name = process.argv.at(2);

/** That tool's file, relative to the root; `undefined` for no name or an unknown one. */
const file = name === undefined ? undefined : TOOLS.get(name);

if (name === undefined) {
    console.log(`Tools — npm run tool -- <name> [args]:\n${listing()}`);
} else if (file === undefined || !existsSync(path.join(root, file))) {
    console.error(`Unknown tool ${JSON.stringify(name)}. Known:\n${listing()}`);
    process.exit(1);
} else if (process.argv.at(3) === '--') {
    // npm drops only the first `--`; a second one makes `parseArgs` (scripts/cli.ts) read every flag
    // after it as a positional, so `reencrypt -- --dry-run` would run for real. Refuse instead.
    console.error(`Drop the extra --: npm run tool -- ${name} --flag`);
    process.exit(1);
} else {
    // Drop the tool's name: the tool reads `process.argv.slice(2)` and must see only its own arguments.
    process.argv.splice(2, 1);
    // Node: the tool does its work on import, exactly as `tsx <file>` ran it.
    // https://nodejs.org/api/esm.html#import-expressions
    import(path.join(root, file)).catch((error: unknown) => {
        console.error(error);
        process.exit(1);
    });
}
