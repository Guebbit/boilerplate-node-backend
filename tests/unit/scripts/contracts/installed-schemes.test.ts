/**
 * `withInstalledSchemesOnly` — the post-bundle step that drops the sign-ins of modules that are not
 * installed. Takes the parsed document and edits it.
 */

import { withInstalledSchemesOnly } from '../../../../scripts/contracts/installed-schemes';
import { parseOpenApi } from '../../../../scripts/contracts/openapi-document';

/** A document that declares the bearer alone, beside sign-ins from modules not installed. */
const DOCUMENT = `
components:
  securitySchemes:
    bearerAuth: { type: http, scheme: bearer }
paths:
  /things:
    get:
      security: [{}, { bearerAuth: [] }, { apiKeyAuth: [] }, { cookieAuth: [] }]
    post:
      security: [{ bearerAuth: [] }, { bearerAuth: [], apiKeyAuth: [] }]
  /public:
    get:
      security: []
`;

/** Parses a fixture, runs the step on it and returns the edited document. */
const run = (yaml: string) => {
    const document = parseOpenApi(yaml);
    withInstalledSchemesOnly(document);
    return document;
};

describe('withInstalledSchemesOnly', () => {
    it('drops an alternative whose scheme no installed module declares', () => {
        const { paths } = run(DOCUMENT);

        expect(paths?.['/things']?.post?.security).toEqual([{ bearerAuth: [] }]);
    });

    it('keeps the anonymous alternative and every declared one', () => {
        const { paths } = run(DOCUMENT);

        expect(paths?.['/things']?.get?.security).toEqual([{}, { bearerAuth: [] }]);
        expect(paths?.['/public']?.get?.security).toEqual([]);
    });

    it('refuses an operation left with no sign-in, rather than publish it as open', () => {
        expect(() =>
            run(`
paths:
  /stream:
    get:
      security: [{}, { cookieAuth: [] }]
`)
        ).toThrow(
            /GET \/stream: every sign-in it lists is from a module not installed \(cookieAuth\)/
        );
    });
});
