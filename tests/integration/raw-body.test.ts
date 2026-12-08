/**
 * The paths a module asks to receive unparsed (`AppModule.rawBodyPaths`), as `installRequestParsing`
 * honours them: the body stays on the request as `rawBody`, matched at a segment boundary under
 * the module's own mount and regardless of case.
 *
 * The module list is a single fake one, so the paths are the test's own rather than any real module's.
 */
import express from 'express';
import supertest from 'supertest';

jest.mock('../../src/modules', () => ({
    __esModule: true,
    enabledModules: [
        {
            name: 'fake',
            personalData: 'none',
            mounts: [{ basePath: '/hooks', router: {} }],
            rawBodyPaths: ['/webhook']
        }
    ],
    servedModuleNames: new Set<string>()
}));

/** Echoes whether the handler would have the exact bytes, and what they were. */
const echoRaw = (request: express.Request, response: express.Response) => {
    response.json({ raw: request.rawBody?.toString() ?? null });
};

/** A bare app: only the parsing the subject installs, and a route per path under test. */
const appWithParsing = async () => {
    const { installRequestParsing } = await import('../../src/app/security');
    const app = express();
    installRequestParsing(app);
    app.post('/{*path}', echoRaw);
    return app;
};

describe('rawBodyPaths', () => {
    it('keeps the exact bytes for the path under the module’s mount, whatever the case', async () => {
        const app = await appWithParsing();
        const bytes = '{ "b":1,   "a":2 }';

        for (const url of [
            '/hooks/webhook',
            '/Hooks/WebHook',
            '/hooks/webhook?x=1',
            '/hooks/webhook/sub'
        ]) {
            const response = await supertest(app)
                .post(url)
                .set('Content-Type', 'application/json')
                .send(bytes);

            expect(response.body).toEqual({ raw: bytes });
        }
    });

    it('does not keep it for a neighbour, a path that only starts the same, or the unmounted path', async () => {
        const app = await appWithParsing();

        for (const url of ['/hooks/other', '/hooks/webhook-test', '/webhook']) {
            const response = await supertest(app)
                .post(url)
                .set('Content-Type', 'application/json')
                .send('{"a":1}');

            expect(response.body).toEqual({ raw: null });
        }
    });
});
