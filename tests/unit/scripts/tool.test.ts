/**
 * @module
 * `npm run tool`, through its real entry point (the script runs on import): what the bare call
 * lists, what a tool is handed on its command line, and how an unknown name ends. The tools
 * themselves are replaced by one that records its arguments.
 *
 * @see docs/reference/package-scripts.md#tools
 */
import fs from 'node:fs';
import { eventually } from '@tests/eventually';

/** What the stand-in tool saw as its own arguments, each time it was imported. */
const mockToolArguments = jest.fn<undefined, [string[]]>();

/**
 * `config:check` stands in for a tool: importing it records `process.argv` as the real one would
 * read it. Inline factory because `jest.mock` is hoisted above the consts.
 */
jest.mock('../../../scripts/ops/check-config', () => {
    mockToolArguments(process.argv.slice(2));
    return {};
});

/** What the process was started with, restored after each case. */
const ORIGINAL_ARGV = process.argv;

/** Records the dispatcher's standard output, silenced; set in `beforeEach`. */
let mockLog: jest.SpyInstance;

/** Records the dispatcher's error output, silenced; set in `beforeEach`. */
let mockError: jest.SpyInstance;

/** Records the exit the dispatcher asks for, without exiting; set in `beforeEach`. */
let mockExit: jest.SpyInstance;

/**
 * Run the dispatcher once, as `npm run tool -- <args>` would.
 *
 * @param args - what follows `npm run tool --`
 */
const runTool = (...args: string[]): Promise<void> => {
    process.argv = ['node', 'scripts/tool.ts', ...args];
    // A fresh load each time: the script does its work when it is imported.
    return jest.isolateModulesAsync(async () => {
        await import('../../../scripts/tool');
    });
};

beforeEach(() => {
    mockToolArguments.mockReset();
    mockLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    mockError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    // Never really exit: the unknown-name branch ends the process.
    mockExit = jest.spyOn(process, 'exit').mockImplementation(() => undefined as never);
});

afterEach(() => {
    process.argv = ORIGINAL_ARGV;
    jest.restoreAllMocks();
});

describe('npm run tool', () => {
    it('lists each tool with the first line of its file header when called with no name', async () => {
        await runTool();

        const listing = String(mockLog.mock.calls[0]?.[0]);
        expect(listing).toMatch(/config:check\s+Judge the environment and exit/u);
        // One line per tool: a wrong path in the map would drop its line without any other symptom.
        expect(listing.split('\n').slice(1)).toHaveLength(11);
        for (const name of [
            'reencrypt',
            'config:check',
            'access:bootstrap',
            'zammad:setup',
            'zammad:replay-erasures',
            'ops:reapply-erasures',
            'refresh:breached-passwords',
            'security:zammad-advisories',
            'db:cache:clear',
            'scenario:images',
            'scenario:tls'
        ])
            expect(listing).toContain(name);
        expect(mockExit).not.toHaveBeenCalled();
    });

    it('leaves a tool off the list when its file is not there', async () => {
        const present = fs.existsSync;
        jest.spyOn(fs, 'existsSync').mockImplementation(
            (file) => !String(file).includes('generate-seed-images') && present(file)
        );

        await runTool();

        const listing = String(mockLog.mock.calls[0]?.[0]);
        expect(listing).not.toContain('scenario:images');
        expect(listing).toContain('scenario:tls');
    });

    it('hands the tool its own arguments, without the tool name', async () => {
        await runTool('config:check', '--dry-run', '--since', '2026-01-01');

        await eventually(() => mockToolArguments.mock.calls.length > 0);
        expect(mockToolArguments).toHaveBeenCalledWith(['--dry-run', '--since', '2026-01-01']);
    });

    it('refuses a bare -- after the name, so a flag is never silently lost', async () => {
        await runTool('config:check', '--', '--dry-run');

        expect(mockExit).toHaveBeenCalledWith(1);
        expect(String(mockError.mock.calls[0]?.[0])).toContain('Drop the extra --');
        expect(mockToolArguments).not.toHaveBeenCalled();
    });

    it('refuses an unknown name with exit code 1 and the list of tools', async () => {
        await runTool('no-such-tool');

        expect(mockExit).toHaveBeenCalledWith(1);
        expect(String(mockError.mock.calls[0]?.[0])).toMatch(
            /Unknown tool "no-such-tool"\. Known:[\s\S]*config:check/u
        );
        expect(mockToolArguments).not.toHaveBeenCalled();
    });
});
