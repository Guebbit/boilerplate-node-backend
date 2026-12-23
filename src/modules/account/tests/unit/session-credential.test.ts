/**
 * @module
 * `sessionCredentialOf`: which session, if any, a request names. A key or a personal token sent
 * beside a session cookie is not that session, so it names none, in either session mode.
 */

import { setEnvironment } from '@tests/environment';
import { sessionCredentialOf } from '../../session/session';
import { requestWith } from '../strategy-doubles';

/** A session id of the shape both strategies read. */
const SESSION_ID = 'ses_abcdefghijklmnopqrstuvwxyz012345';

describe.each(['jwt', 'cookie'] as const)('sessionCredentialOf in %s mode', (mode) => {
    beforeEach(() => {
        setEnvironment({ NODE_SESSION_MODE: mode });
    });

    it('names the session of a request a session carried', () => {
        expect(
            sessionCredentialOf(requestWith({ cookie: SESSION_ID, credentialKind: 'session' }))
        ).toBe(SESSION_ID);
    });

    it.each(['api_key', 'personal_token'] as const)(
        'names no session for a %s request, though the session cookie came with it',
        (credentialKind) => {
            const request = requestWith({
                cookie: SESSION_ID,
                authorization: 'Bearer pat_abcdefgh_secret',
                credentialKind
            });

            expect(sessionCredentialOf(request)).toBeUndefined();
        }
    );
});

describe('sessionCredentialOf in cookie mode, for a session sent as a bearer', () => {
    beforeEach(() => {
        setEnvironment({ NODE_SESSION_MODE: 'cookie' });
    });

    it('names the session a `ses_…` bearer carries, with no cookie beside it', () => {
        const request = requestWith({
            authorization: `Bearer ${SESSION_ID}`,
            via: 'bearer',
            credentialKind: 'session'
        });

        expect(sessionCredentialOf(request)).toBe(SESSION_ID);
    });

    it('names no session for a `pat_…` bearer, even beside a live session cookie', () => {
        const request = requestWith({
            cookie: SESSION_ID,
            authorization: 'Bearer pat_abcdefgh_secret',
            credentialKind: 'personal_token'
        });

        expect(sessionCredentialOf(request)).toBeUndefined();
    });
});
