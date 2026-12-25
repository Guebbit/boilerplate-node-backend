/**
 * The demo profile's own secrets: `.env`'s value when it has one, else a new random key on every
 * start, so no working credential sits in the repository.
 */
import { demoSecret } from '@scenarios/support/demo-secret';

describe('demoSecret', () => {
    it('keeps the value .env gives', () => {
        expect(demoSecret('a-key-of-my-own')).toBe('a-key-of-my-own');
    });

    it.each([undefined, ''])('makes a 32-byte hex key when .env gives %p', (fromDotenv) => {
        expect(demoSecret(fromDotenv)).toMatch(/^[\da-f]{64}$/);
    });

    it('makes a new one on every start', () => {
        expect(demoSecret(undefined)).not.toBe(demoSecret(undefined));
    });
});
