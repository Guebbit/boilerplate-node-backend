import { asStub } from '@tests/stub';
import { makeResponseStub } from '@tests/express';
import type { Request } from 'express';
import type { FileFilterCallback } from 'multer';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
    fileFilter,
    maxUploadBytes,
    resolveUploadDestination,
    resolveUploadFilename,
    uploadStagingPath,
    validateUploadedImages
} from '@infrastructure/http/middlewares/upload';
import { currentEnvironment } from '@infrastructure/config/store';
import { setEnvironment } from '@tests/environment';

/**
 * The upload callbacks.
 *
 * They look like plumbing and are actually the whole of this repo's upload security: a field
 * whitelist, a name that is never derived from client input, and a type check. Each is a
 * `(request, file, callback)` that multer's storage engine keeps to itself, so they were
 * unreachable from a test until they were exported — which is why none of this was asserted.
 *
 * Written against behaviour a reviewer would want guaranteed, not against the current lines: a
 * refactor that keeps the guarantees should keep these green.
 */

/** An uploaded file stub; a case overrides only the fields it tests. */
const fileOf = (overrides: Partial<Express.Multer.File> = {}) =>
    asStub<Express.Multer.File>({
        fieldname: 'imageUpload',
        originalname: 'holiday.png',
        mimetype: 'image/png',
        ...overrides
    });

/** A bare request stub. */
const request = asStub<Request>({});

/** What `fileFilter` told multer about the file: the error it raised, and the accept flag. */
const filtered = (file: Express.Multer.File) => {
    let outcome: { error: Error | null; accept: boolean | undefined } | undefined;
    fileFilter(
        request,
        file,
        asStub<FileFilterCallback>((error: Error | null, accept: boolean | undefined) => {
            outcome = { error, accept };
        })
    );
    return outcome;
};

/** Whether `fileFilter` let the file through. */
const accepted = (file: Express.Multer.File) => {
    const outcome = filtered(file);
    return outcome?.error === null && outcome.accept === true;
};

/** Runs a `(error, value)` callback style function and returns both arms. */
const capture = (
    run: (callback: (error: Error | null, value: string) => void) => void
): { error: Error | null; value: string } => {
    let captured: { error: Error | null; value: string } = {
        error: null,
        value: ''
    };
    run((error, value) => {
        captured = { error, value };
    });
    return captured;
};

/** The async form of {@link capture}: the destination callback now waits on a `mkdir`. */
const captureAsync = (run: (callback: (error: Error | null, value: string) => void) => void) =>
    new Promise<{ error: Error | null; value: string }>((resolve) => {
        run((error, value) => resolve({ error, value }));
    });

describe('maxUploadBytes', () => {
    /**
     * Read at call time, not at import. Multer freezes `limits` when the instance is constructed,
     * so building it at module scope fixed the cap before `.env` was necessarily loaded — and left
     * a test setting the variable with no way to tell whether its value had been used.
     */
    it('answers the configured value rather than one captured at import', () => {
        setEnvironment({ NODE_MAX_UPLOAD_BYTES: '2048' });

        expect(maxUploadBytes()).toBe(2048);
    });

    it('takes the default for a blank value, which is an unset one', () => {
        setEnvironment({ NODE_MAX_UPLOAD_BYTES: '' });

        expect(maxUploadBytes()).toBe(5 * 1024 * 1024);
    });

    it.each(['not-a-number', '5mb', '0', '-1'])(
        'refuses %p, which is not a size, instead of quietly taking the default',
        (value) => {
            setEnvironment({ NODE_MAX_UPLOAD_BYTES: value });

            expect(() => maxUploadBytes()).toThrow(/NODE_MAX_UPLOAD_BYTES/);
        }
    );
});

describe('resolveUploadDestination', () => {
    let staging: string;

    beforeEach(async () => {
        /**
         * Deliberately a path that does NOT exist yet — multer will not create its destination, so
         * the resolver has to, and an upload against a fresh container must not fail on that.
         */
        staging = path.join(await mkdtemp(path.join(tmpdir(), 'staging-test-')), 'uploads');
        setEnvironment({ NODE_UPLOAD_STAGING_PATH: staging });
    });

    afterEach(async () => {
        await rm(path.dirname(staging), { recursive: true, force: true });
    });

    it('stages a known upload field in the configured directory, creating it', async () => {
        const { error, value } = await captureAsync((callback) =>
            resolveUploadDestination(request, fileOf(), callback)
        );

        expect(error).toBeNull();
        expect(value).toBe(staging);
        expect(existsSync(staging)).toBe(true);
    });

    /**
     * The property the staging directory exists for. While a request is in flight its upload has
     * passed no check yet — not the content check, not validation — so it must not be sitting
     * somewhere `express.static` will hand to anyone who asks.
     */
    it('never stages inside the served public directory', () => {
        setEnvironment({ NODE_UPLOAD_STAGING_PATH: undefined });
        const publicRoot = path.resolve(currentEnvironment().NODE_PUBLIC_PATH ?? 'public');

        expect(path.resolve(uploadStagingPath()).startsWith(publicRoot + path.sep)).toBe(false);
    });

    /**
     * A whitelist, not a blacklist. An unexpected field name is more likely an attack or a client
     * bug than a legitimate upload, and defaulting it into a shared directory is how uploads end
     * up somewhere nobody is watching.
     */
    it.each(['pdfUpload', 'avatar', '', '../../etc'])(
        'rejects the unknown field %p instead of defaulting it somewhere',
        (fieldname) => {
            const { error, value } = capture((callback) =>
                resolveUploadDestination(request, fileOf({ fieldname }), callback)
            );

            expect(error).toBeInstanceOf(Error);
            expect(value).toBe('');
        }
    );
});

describe('resolveUploadFilename', () => {
    /**
     * The property that matters: nothing a client controls reaches the filesystem path. Reusing
     * `originalname` would allow traversal, silent overwrites by collision, and enumeration of
     * other users' uploads.
     */
    it.each([
        ['a traversal attempt', '../../etc/passwd.png'],
        ['an absolute path', '/etc/shadow.png'],
        ['a null byte', 'evil\0.png'],
        ['an ordinary name', 'holiday.png']
    ])('derives a random name, discarding %s', (_label, originalname) => {
        const { error, value } = capture((callback) =>
            resolveUploadFilename(request, fileOf({ originalname }), callback)
        );

        expect(error).toBeNull();
        expect(value).toMatch(/^[\da-f]{32}\.png$/);
    });

    it('produces a different name every time, so an upload cannot overwrite another', () => {
        const names = new Set(
            Array.from(
                { length: 50 },
                () =>
                    capture((callback) => resolveUploadFilename(request, fileOf(), callback)).value
            )
        );

        expect(names.size).toBe(50);
    });

    /**
     * A type outside the accepted set cannot reach here — `fileFilter` rejects it first — but if
     * one ever did, it must not become an extension a static server would honour.
     */
    it('falls back to an inert extension for an unrecognised type', () => {
        const { value } = capture((callback) =>
            resolveUploadFilename(request, fileOf({ mimetype: 'text/html' }), callback)
        );

        expect(value.endsWith('.bin')).toBe(true);
    });
});

describe('fileFilter', () => {
    it.each(['image/png', 'image/jpeg', 'image/jpg'])('accepts %s', (mimetype) => {
        expect(accepted(fileOf({ mimetype }))).toBe(true);
    });

    it.each(['application/pdf', 'text/html', 'image/svg+xml', 'application/octet-stream'])(
        'rejects %s',
        (mimetype) => {
            expect(accepted(fileOf({ mimetype }))).toBe(false);
        }
    );

    /**
     * A rejected file is an ERROR, not a silent drop: a dropped file leaves the request a 200 and
     * the sender never learns the type was wrong. The error is answered as the 415 by the
     * upload chain (see the integration test).
     */
    it('fails the request rather than dropping a rejected file', () => {
        const outcome = filtered(fileOf({ mimetype: 'application/pdf' }));

        expect(outcome?.error).toBeInstanceOf(Error);
        expect(outcome?.accept).toBeUndefined();
    });
});

// ─── validateUploadedImages: the content check ───────────────────────────────
/**
 * The middleware that decides whether an upload's BYTES are what its headers claimed.
 *
 * Why:     the security control the upload path is arranged around. `fileFilter` sees only the
 *          declared `Content-Type`, which the client chooses, so a disguised file passes it. Only
 *          this check reads the leading bytes, and only it runs late enough: they do not exist
 *          until multer has written them.
 * Rejects: 1. the bytes are not a recognised image at all (the disguised upload);
 *          2. the bytes ARE an image, but not the declared one. Easy to miss: the declared type
 *             chose the stored file EXTENSION, which a static server reads to pick the
 *             `Content-Type` it serves, so JPEG bytes stored as `.png` are served as `image/png`.
 * Deletes: a rejected file is DELETED. Keeping it costs disk on every probe, and staging uploads
 *          privately only works if a rejected file lives for milliseconds.
 */
const mockIdentifyImageFile = jest.fn<Promise<string | undefined>, [string]>();

/** Stands in for deleting a file; the cases assert which paths were deleted. */
const mockDeleteFile = jest.fn<Promise<void>, [string]>();

jest.mock('@infrastructure/adapters/image-signatures', () => ({
    ...jest.requireActual('@infrastructure/adapters/image-signatures'),
    identifyImageFile: (filePath: string) => mockIdentifyImageFile(filePath)
}));

jest.mock('@infrastructure/adapters/filesystem', () => ({
    ...jest.requireActual('@infrastructure/adapters/filesystem'),
    deleteFile: (filePath: string) => mockDeleteFile(filePath)
}));

jest.mock('@infrastructure/adapters/logger', () => ({
    logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }
}));

/**
 * A request carrying one staged file, the `multer.single()` shape.
 *
 * `request.file` is also where the DECLARED type lives, so this is the only shape in which
 * the declared-vs-actual comparison has anything to compare.
 */
const requestWithFile = (filePath: string, mimetype?: string) =>
    asStub<Request>({ file: { path: filePath, mimetype }, requestId: 'test-request' });

/**
 * Run the middleware and resolve once it settles — either by calling `next` (pass-through, or a
 * genuine error from the `.catch()` branch) or by answering the response directly (a rejection no
 * longer throws something for the central error handler to translate, it answers in place).
 */
const runMiddleware = (
    request: Request
): Promise<{ next: jest.Mock; response: ReturnType<typeof makeResponseStub> }> =>
    new Promise((resolve) => {
        const response = makeResponseStub();
        let settled = false;
        const settle = () => {
            if (settled) return;
            settled = true;
            resolve({ next, response });
        };
        const next = jest.fn(() => settle());
        response.json.mockImplementation(() => {
            settle();
            return response;
        });

        validateUploadedImages(request, response as never, next as never);
    });

describe('validateUploadedImages', () => {
    beforeEach(() => {
        // The folder every case's file sits in: the middleware builds the path from it.
        setEnvironment({ NODE_UPLOAD_STAGING_PATH: '/tmp' });
        mockDeleteFile.mockImplementation(() => Promise.resolve());
    });

    it('passes a request with no uploads straight through', async () => {
        const { next, response } = await runMiddleware(asStub<Request>({ requestId: 'x' }));

        expect(next).toHaveBeenCalledWith();
        expect(response.json).not.toHaveBeenCalled();
        expect(mockIdentifyImageFile).not.toHaveBeenCalled();
    });

    it('accepts a file whose bytes match what was declared', async () => {
        mockIdentifyImageFile.mockImplementation(() => Promise.resolve('image/png'));

        const { next, response } = await runMiddleware(requestWithFile('/tmp/a.png', 'image/png'));

        expect(next).toHaveBeenCalledWith();
        expect(response.json).not.toHaveBeenCalled();
        expect(mockDeleteFile).not.toHaveBeenCalled();
    });

    it('rejects and deletes a file whose bytes are not an image at all', async () => {
        /**
         * The disguised upload: a script named `.png` and declared `image/png`. `fileFilter` let
         * it through, because everything it can see says image.
         * `undefined` is `identifyImageFile`'s answer for "these bytes are not an image".
         */
        mockIdentifyImageFile.mockResolvedValue(undefined);

        const { response } = await runMiddleware(requestWithFile('/tmp/evil.png', 'image/png'));

        expect(response.status).toHaveBeenCalledWith(422);
        expect(mockDeleteFile).toHaveBeenCalledWith('/tmp/evil.png');
    });

    it('rejects an image of the wrong kind, not merely a non-image', async () => {
        /**
         * Real JPEG bytes, declared as PNG. Every "is it an image" check passes; this is the
         * comparison against the DECLARED type, and it is the half a simpler implementation
         * leaves out.
         */
        mockIdentifyImageFile.mockImplementation(() => Promise.resolve('image/jpeg'));

        const { response } = await runMiddleware(
            requestWithFile('/tmp/mislabelled.png', 'image/png')
        );

        expect(response.status).toHaveBeenCalledWith(422);
        expect(mockDeleteFile).toHaveBeenCalledWith('/tmp/mislabelled.png');
    });

    it('treats image/jpg as image/jpeg rather than a mismatch', async () => {
        /**
         * A widespread client-side spelling that is not a real MIME type. Rejecting it would fail
         * legitimate uploads, so it is normalised before the comparison.
         */
        mockIdentifyImageFile.mockImplementation(() => Promise.resolve('image/jpeg'));

        const { next, response } = await runMiddleware(
            requestWithFile('/tmp/photo.jpg', 'image/jpg')
        );

        expect(next).toHaveBeenCalledWith();
        expect(response.json).not.toHaveBeenCalled();
    });

    it('still requires a recognised image when nothing was declared', async () => {
        /**
         * With no declared type there is nothing to compare against, so only the first rejection
         * applies — but it must still apply. Skipping the check when the header is absent would
         * make the whole control opt-out by the client.
         * `undefined` is `identifyImageFile`'s answer for "these bytes are not an image".
         */
        mockIdentifyImageFile.mockResolvedValue(undefined);

        const { response } = await runMiddleware(requestWithFile('/tmp/unknown.bin'));

        expect(response.status).toHaveBeenCalledWith(422);
    });

    it('surfaces an identification failure instead of accepting the upload', async () => {
        /**
         * Failing open here would mean an unreadable staging directory silently disables the
         * content check — the control would be off exactly when the system is unhealthy.
         */
        mockIdentifyImageFile.mockImplementation(() => Promise.reject(new Error('EIO')));

        const { next } = await runMiddleware(requestWithFile('/tmp/a.png', 'image/png'));

        expect(next).toHaveBeenCalledWith(expect.any(Error));
    });
});
