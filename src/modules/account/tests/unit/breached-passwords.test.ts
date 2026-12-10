/**
 * @module
 * Breached-password checks — rung 1 (the bundled list), rung 2 (HIBP, `fetch` faked throughout,
 * same as `oauth-github.test.ts` / `oauth-google.test.ts`), and `assertPasswordNotBreached`
 * combining both.
 */

import { createHash } from 'node:crypto';
import {
    isInBundledBreachList,
    checkHibpRange,
    checkPasswordBreach,
    assertPasswordNotBreached
} from '../../services/breached-passwords';
import { setEnvironment } from '@tests/environment';
import {
    MINIMAL_PASSWORD,
    PASSPHRASE_PASSWORD,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';

/** In the committed list — see `src/modules/account/scripts/refresh-breached-passwords.ts`. */
const IN_LIST_PASSWORD = 'Password1!';

/** Within the length bounds but not in the (top ~20k-entry) bundled list. */
const NOT_IN_LIST_PASSWORD = 'Xk9$mQzR7pL2!';

/** One mocked `fetch` text response. `ok = false` is how a case makes HIBP answer a non-200. */
const textResponse = (body: string, ok = true): Response =>
    // A real `Response`: the lookup reads the body through a stream with a byte cap.
    new Response(body, { status: ok ? 200 : 503 });

/** The saved switches, restored after every case — the same pattern `antibot-providers` uses. */

afterEach(() => {
    jest.restoreAllMocks();
});

describe('isInBundledBreachList', () => {
    it('matches a password known to be in the committed list', () => {
        expect(isInBundledBreachList(IN_LIST_PASSWORD)).toBe(true);
    });

    it('misses a password absent from the list', () => {
        expect(isInBundledBreachList(NOT_IN_LIST_PASSWORD)).toBe(false);
    });

    it.each([
        ['PLAIN_PASSWORD', PLAIN_PASSWORD],
        ['REPLACEMENT_PASSWORD', REPLACEMENT_PASSWORD],
        ['MINIMAL_PASSWORD', MINIMAL_PASSWORD],
        ['PASSPHRASE_PASSWORD', PASSPHRASE_PASSWORD]
    ])('keeps the shared fixture %s off the bundled list', (_name, password) => {
        /**
         * The signup/change/reset paths call `assertPasswordNotBreached` ahead of anything else —
         * a fixture that collides with the list fails every test that signs up with it, and reads
         * as an unrelated 422 rather than as this constant needing a new value.
         */
        expect(isInBundledBreachList(password)).toBe(false);
    });
});

describe('checkHibpRange', () => {
    it('sends only the first 5 hex characters of the SHA-1 hash, never the full one', async () => {
        const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(textResponse(''));

        await checkHibpRange(NOT_IN_LIST_PASSWORD);

        const hash = createHash('sha1').update(NOT_IN_LIST_PASSWORD).digest('hex').toUpperCase();
        const [url] = fetchSpy.mock.calls[0] as [string];
        expect(url).toBe(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`);
        expect(url).not.toContain(hash.slice(5));
    });

    it('rejects when the response contains the matching suffix', async () => {
        const hash = createHash('sha1').update(NOT_IN_LIST_PASSWORD).digest('hex').toUpperCase();
        const suffix = hash.slice(5);
        jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
            textResponse(`${suffix}:584516\r\nSOMEOTHERSUFFIX0000000000000000000:1`)
        );

        await expect(checkHibpRange(NOT_IN_LIST_PASSWORD)).resolves.toEqual({
            breached: true,
            count: 584_516
        });
    });

    it('ignores a padding line for the matching suffix, which carries count 0', async () => {
        const hash = createHash('sha1').update(NOT_IN_LIST_PASSWORD).digest('hex').toUpperCase();
        jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
            textResponse(`${hash.slice(5)}:0\r\nSOMEOTHERSUFFIX0000000000000000000:1`)
        );

        await expect(checkHibpRange(NOT_IN_LIST_PASSWORD)).resolves.toEqual({ breached: false });
    });

    it('never follows a redirect', async () => {
        const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(textResponse(''));

        await checkHibpRange(NOT_IN_LIST_PASSWORD);

        expect(fetchSpy.mock.calls[0][1]).toMatchObject({ redirect: 'error' });
    });

    it('accepts (fails open) on an answer longer than the byte cap, without buffering it', async () => {
        jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(textResponse('x'.repeat(1_048_577)));

        await expect(checkHibpRange(NOT_IN_LIST_PASSWORD)).resolves.toEqual({ breached: false });
    });

    it('accepts (fails open) when fetch rejects outright', async () => {
        jest.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('network down'));

        await expect(checkHibpRange(NOT_IN_LIST_PASSWORD)).resolves.toEqual({ breached: false });
    });

    it('accepts (fails open) on a non-200 response', async () => {
        jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(textResponse('', false));

        await expect(checkHibpRange(NOT_IN_LIST_PASSWORD)).resolves.toEqual({ breached: false });
    });
});

describe('checkPasswordBreach', () => {
    it.each(['12345678', 'password', 'iloveyou', 'qwertyuiop', 'password1'])(
        'counts the common password %s as breached from the bundled list alone',
        async (password) => {
            setEnvironment({ NODE_PASSWORD_BREACH_LIST: 'on' });
            setEnvironment({ NODE_PASSWORD_BREACH_HIBP: 'off' });

            await expect(checkPasswordBreach(password)).resolves.toEqual({ breached: true });
        }
    );

    it('short-circuits on rung 1 without calling fetch', async () => {
        setEnvironment({ NODE_PASSWORD_BREACH_LIST: 'on' });
        setEnvironment({ NODE_PASSWORD_BREACH_HIBP: 'on' });
        const fetchSpy = jest.spyOn(globalThis, 'fetch');

        await expect(checkPasswordBreach(IN_LIST_PASSWORD)).resolves.toEqual({ breached: true });
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('skips rung 2 entirely when it is disabled', async () => {
        setEnvironment({ NODE_PASSWORD_BREACH_LIST: 'on' });
        setEnvironment({ NODE_PASSWORD_BREACH_HIBP: 'off' });
        const fetchSpy = jest.spyOn(globalThis, 'fetch');

        await expect(checkPasswordBreach(NOT_IN_LIST_PASSWORD)).resolves.toEqual({
            breached: false
        });
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('falls through to rung 2 when rung 1 misses and HIBP is enabled', async () => {
        setEnvironment({ NODE_PASSWORD_BREACH_LIST: 'on' });
        setEnvironment({ NODE_PASSWORD_BREACH_HIBP: 'on' });
        jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(textResponse(''));

        await expect(checkPasswordBreach(NOT_IN_LIST_PASSWORD)).resolves.toEqual({
            breached: false
        });
    });
});

describe('assertPasswordNotBreached', () => {
    it('returns a validation error, never saying which rung caught it', async () => {
        setEnvironment({ NODE_PASSWORD_BREACH_LIST: 'on' });

        await expect(assertPasswordNotBreached(IN_LIST_PASSWORD)).resolves.toEqual([
            {
                code: 'VALIDATION_ERROR',
                message: expect.any(String) as string,
                details: { field: 'password' }
            }
        ]);
    });

    it('returns no errors for an acceptable password', async () => {
        setEnvironment({ NODE_PASSWORD_BREACH_LIST: 'on' });
        setEnvironment({ NODE_PASSWORD_BREACH_HIBP: 'off' });

        await expect(assertPasswordNotBreached(NOT_IN_LIST_PASSWORD)).resolves.toEqual([]);
    });
});
