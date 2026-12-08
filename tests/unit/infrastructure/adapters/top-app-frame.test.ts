/**
 * `src/infrastructure/adapters/top-app-frame.ts`: the first frame of a stack that is the
 * repository's own code.
 */
import { topAppFrame } from '@infrastructure/adapters/top-app-frame';

/** The repository root the frames below are relative to. */
const ROOT = '/app';

/** A stack with the given frames, one `    at` line each. */
const stackOf = (...frames: string[]) =>
    ['Error: boom', ...frames.map((f) => `    at ${f}`)].join('\n');

describe('topAppFrame', () => {
    it('names the file relative to the root, the line and the function', () => {
        const stack = stackOf('createNote (/app/src/modules/notes/service.ts:42:11)');

        expect(topAppFrame(stack, ROOT)).toEqual({
            filepath: 'src/modules/notes/service.ts',
            lineno: 42,
            function: 'createNote'
        });
    });

    it('skips a dependency and a node: internal, and takes the next app frame', () => {
        const stack = stackOf(
            'Collection.insertOne (/app/node_modules/mongodb/lib/collection.js:7:3)',
            'process.processTicksAndRejections (node:internal/process/task_queues:95:5)',
            'save (/app/src/a.ts:3:1)',
            'later (/app/src/b.ts:9:9)'
        );

        expect(topAppFrame(stack, ROOT)).toMatchObject({ filepath: 'src/a.ts', lineno: 3 });
    });

    it('skips a file outside the root', () => {
        const stack = stackOf('elsewhere (/usr/lib/x.js:1:1)', 'mine (/app/src/a.ts:2:2)');

        expect(topAppFrame(stack, ROOT)).toMatchObject({ filepath: 'src/a.ts' });
    });

    it.each([
        ['no frame at all', 'Error: boom'],
        [
            'only dependencies and internals',
            stackOf('x (/app/node_modules/a/b.js:1:1)', 'y (node:fs:1:1)')
        ],
        ['no stack', undefined]
    ])('answers nothing for %s', (_label, stack) => {
        expect(topAppFrame(stack, ROOT)).toBeUndefined();
    });

    it('leaves the function out of an anonymous frame, and strips async', () => {
        expect(topAppFrame(stackOf('/app/src/a.ts:5:1'), ROOT)).toEqual({
            filepath: 'src/a.ts',
            lineno: 5
        });
        expect(topAppFrame(stackOf('async run (/app/src/a.ts:5:1)'), ROOT)).toMatchObject({
            function: 'run'
        });
    });

    it('reads an ESM file:// frame', () => {
        expect(topAppFrame(stackOf('go (file:///app/src/a.ts:8:2)'), ROOT)).toMatchObject({
            filepath: 'src/a.ts',
            lineno: 8
        });
    });

    it('defaults the root to the working directory', () => {
        const frame = topAppFrame(new Error('here').stack);

        expect(frame?.filepath).toBe('tests/unit/infrastructure/adapters/top-app-frame.test.ts');
    });
});
