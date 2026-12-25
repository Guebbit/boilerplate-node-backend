/**
 * @module
 * Static file serving for uploads and other public assets.
 */

import path from 'node:path';
import express from 'express';
import type { Express } from 'express';
import { imageConfig } from '@infrastructure/adapters/config';

/** How long a fixed-name asset (favicon, web manifest) may be cached: a day, so a change lands. */
const FIXED_NAME_CACHE_CONTROL = 'public, max-age=86400';

/** The served types Express sends without a charset, with it (ASVS 5.0 4.1.1). Both files are UTF-8. */
const TYPES_WITH_CHARSET: Partial<Record<string, string>> = {
    '.svg': 'image/svg+xml; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8'
};

/**
 * Install the public asset handler.
 *
 * @param app - the express application to configure
 */
export const installStatic = (app: Express): void => {
    /**
     * Uploaded images and other public assets.
     *
     * Served here rather than by a reverse proxy so the guarantees stay where the test suite can
     * hold them. What makes it safe is upstream: a stored file's extension comes from a closed set
     * (`resolveUploadFilename`) and its bytes are verified to match, so `express.static` — which
     * derives `Content-Type` from the extension — can never answer `text/html` from an upload path.
     *
     * The options:
     * - `dotfiles: 'ignore'` — a stray `.env` under `public/` is a 404, not a disclosure.
     * - `index: false` — no directory listing, so upload names stay unguessable.
     * - `redirect: false` — a directory without its slash is the API's 404, not Express's own HTML
     *   redirect page, whose CSP has no `frame-ancestors`.
     * - a charset on SVG and XML by extension — a fork that serves one in another encoding must
     *   change the table (RFC 7303 §3.1).
     * - `Cross-Origin-Resource-Policy: cross-origin` — helmet defaults to `same-origin`, which is
     *   right for JSON and wrong for an image the paired frontend loads from another port.
     * - `immutable`, one year, for `images/` — those names are random or content-hashed, so a
     *   URL's bytes never change. Everything else (favicon, web manifest) keeps its name across
     *   edits, so it gets a day; set here, `express.static` leaves an existing `Cache-Control` be.
     */
    const root = imageConfig().NODE_PUBLIC_PATH;
    app.use(
        express.static(root, {
            dotfiles: 'ignore',
            index: false,
            redirect: false,
            maxAge: '1y',
            immutable: true,
            setHeaders: (response, filePath) => {
                response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
                const type = TYPES_WITH_CHARSET[path.extname(filePath).toLowerCase()];
                if (type) response.setHeader('Content-Type', type);
                const [topDirectory] = path.relative(root, filePath).split(path.sep);
                if (topDirectory !== 'images')
                    response.setHeader('Cache-Control', FIXED_NAME_CACHE_CONTROL);
            }
        })
    );
};
