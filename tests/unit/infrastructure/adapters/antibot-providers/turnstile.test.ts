/**
 * The Turnstile provider's refusals and what each one logs. The verdict is always `refused` when
 * Cloudflare does not pass the token; the log level says whose fault it is — the deployment's
 * (the secret), Cloudflare's or the network's, or only the visitor's (nothing).
 */

import { turnstileProvider } from '@infrastructure/adapters/antibot-providers/turnstile';
import { logger } from '@infrastructure/adapters/logger';
import { setEnvironment } from '@tests/environment';

/** The logger's two levels the provider writes to, silenced and watched. */
const spies = () => ({
    warn: jest.spyOn(logger, 'warn').mockImplementation(() => logger),
    error: jest.spyOn(logger, 'error').mockImplementation(() => logger)
});

beforeEach(() => {
    setEnvironment({ NODE_ANTIBOT_PROVIDER: 'turnstile' });
    setEnvironment({ NODE_ANTIBOT_TURNSTILE_SECRET: 'the-deployment-secret' });
});

describe('the turnstile provider', () => {
    it('passes a token Cloudflare vouches for, and logs nothing', async () => {
        jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true }));
        const { warn, error } = spies();

        await expect(turnstileProvider.verify('a-token')).resolves.toBe('ok');
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
    });

    it.each(['missing-input-secret', 'invalid-input-secret'])(
        'refuses on %s and logs an error that names the code, never the token or the secret',
        async (code) => {
            jest.spyOn(globalThis, 'fetch').mockResolvedValue(
                Response.json({ success: false, 'error-codes': [code] })
            );
            const { warn, error } = spies();

            await expect(turnstileProvider.verify('a-visitor-token')).resolves.toBe('refused');

            expect(error).toHaveBeenCalledTimes(1);
            expect(error).toHaveBeenCalledWith('Turnstile refused the deployment secret', {
                provider: 'turnstile',
                errorCodes: [code]
            });
            expect(warn).not.toHaveBeenCalled();
            expect(JSON.stringify(error.mock.calls)).not.toContain('a-visitor-token');
            expect(JSON.stringify(error.mock.calls)).not.toContain('the-deployment-secret');
        }
    );

    it.each(['missing-input-response', 'invalid-input-response', 'timeout-or-duplicate'])(
        'refuses on the visitor code %s and says nothing',
        async (code) => {
            jest.spyOn(globalThis, 'fetch').mockResolvedValue(
                Response.json({ success: false, 'error-codes': [code] })
            );
            const { warn, error } = spies();

            await expect(turnstileProvider.verify('a-token')).resolves.toBe('refused');
            expect(warn).not.toHaveBeenCalled();
            expect(error).not.toHaveBeenCalled();
        }
    );

    it.each(['bad-request', 'internal-error'])(
        'refuses on %s and warns with the code',
        async (code) => {
            jest.spyOn(globalThis, 'fetch').mockResolvedValue(
                Response.json({ success: false, 'error-codes': [code] })
            );
            const { warn, error } = spies();

            await expect(turnstileProvider.verify('a-token')).resolves.toBe('refused');
            expect(warn).toHaveBeenCalledWith('Turnstile verification failed', {
                provider: 'turnstile',
                errorCodes: [code]
            });
            expect(error).not.toHaveBeenCalled();
        }
    );

    it('treats error-codes that are not an array of strings as no codes, and warns', async () => {
        jest.spyOn(globalThis, 'fetch').mockResolvedValue(
            Response.json({ success: false, 'error-codes': 'invalid-input-secret' })
        );
        const { warn, error } = spies();

        await expect(turnstileProvider.verify('a-token')).resolves.toBe('refused');
        expect(warn).toHaveBeenCalledWith('Turnstile verification failed', {
            provider: 'turnstile',
            errorCodes: []
        });
        expect(error).not.toHaveBeenCalled();
    });

    it('refuses on a non-2xx answer and warns with its status', async () => {
        jest.spyOn(globalThis, 'fetch').mockResolvedValue(
            Response.json({ success: true }, { status: 503 })
        );
        const { warn } = spies();

        await expect(turnstileProvider.verify('a-token')).resolves.toBe('refused');
        expect(warn).toHaveBeenCalledWith('Turnstile verification failed', {
            provider: 'turnstile',
            status: 503
        });
    });

    it('refuses on a network failure and warns with the cause', async () => {
        const cause = new Error('network down');
        jest.spyOn(globalThis, 'fetch').mockRejectedValue(cause);
        const { warn } = spies();

        await expect(turnstileProvider.verify('a-token')).resolves.toBe('refused');
        expect(warn).toHaveBeenCalledWith('Turnstile verification failed', {
            provider: 'turnstile',
            error: cause
        });
    });
});
