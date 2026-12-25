/**
 * @module
 * The secure headers of both processes, the web app and the worker's listener: helmet's defaults,
 * with framing and `<base>` refused. Neither serves a page, so nothing they answer may be framed
 * (ASVS 5.0 3.4.3, 3.4.6).
 *
 * @see docs/understand/defences/infrastructure.md#headers-the-browser-acts-on
 */

import helmet from 'helmet';

/**
 * helmet: sets the headers and drops `X-Powered-By`. A directive named here replaces its default,
 * the others stay. `X-Frame-Options` is for browsers that ignore `frame-ancestors`.
 * https://helmetjs.github.io/
 */
export const secureHeaders = helmet({
    contentSecurityPolicy: { directives: { baseUri: ["'none'"], frameAncestors: ["'none'"] } },
    xFrameOptions: { action: 'deny' }
});
