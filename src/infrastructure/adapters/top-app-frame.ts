/**
 * @module
 * Where an error was thrown, as one line of the repository's own code.
 *
 * A production log line carries no stack (paths and dependency internals, see `logger.ts`), and
 * the first line of a stack repeats the message unmasked. The top frame inside the repository
 * names no data, and answers the one question a 500 leaves: which line failed.
 *
 * Relative imports only: `logger.ts` sits on jest's `globalSetup` import chain.
 *
 * @see docs/operate/winston.md#what-an-error-log-looks-like
 */

import path from 'node:path';

/** The first frame of a stack that is the repository's own code. */
export interface AppFrame {
    /** Path of the file, relative to the repository root. */
    filepath: string;
    /** 1-based line of the throw or call. */
    lineno: number;
    /** The function's name; absent for an anonymous frame, never a made-up one. */
    function?: string;
}

/**
 * One V8 frame line: `    at name (file:line:col)`, `    at file:line:col`.
 * https://v8.dev/docs/stack-trace-api
 */
const FRAME = /^\s+at (?:(.+?) \()?(.+?):(\d+):\d+\)?$/;

/**
 * The first frame of `stack` that lies inside `root` and outside `node_modules`.
 *
 * Skipped: `node:` internals (not an absolute path), a file outside `root`, a file under a
 * `node_modules` folder, and any line that is not a frame. Nothing found: `undefined`.
 *
 * @param stack - an `Error`'s `stack` string
 * @param root - the repository root; the working directory, where production runs `src/main.ts`
 */
export const topAppFrame = (
    stack: string | undefined,
    root: string = process.cwd()
): AppFrame | undefined => {
    for (const line of (stack ?? '').split('\n')) {
        const match = FRAME.exec(line);
        if (!match) continue;
        const [, name = '', file = '', lineno = ''] = match;

        // ESM frames are `file:///abs/path`.
        const absolute = file.startsWith('file://') ? file.slice('file://'.length) : file;
        const filepath = path.isAbsolute(absolute) ? path.relative(root, absolute) : '';
        if (
            filepath === '' ||
            filepath === '..' ||
            filepath.startsWith(`..${path.sep}`) ||
            path.isAbsolute(filepath) ||
            filepath.split(path.sep).includes('node_modules')
        )
            continue;

        const functionName = name.replace(/^async /, '');
        return {
            filepath,
            lineno: Number(lineno),
            ...(functionName && { function: functionName })
        };
    }
    return undefined;
};
