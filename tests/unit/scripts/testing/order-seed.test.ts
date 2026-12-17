/**
 * `scripts/testing/order-seed.ts` — one commit, one shuffle order.
 */
import { execFileSync } from 'node:child_process';
import { setProcessEnvironment } from '@tests/environment';
import { commitSeed, seedOf } from '../../../../scripts/testing/order-seed';

describe('seedOf', () => {
    it('is the same for the same commit and differs between commits', () => {
        expect(seedOf('3f64e54f0aaaaaaa')).toBe(seedOf('3f64e54f0aaaaaaa'));
        expect(seedOf('3f64e54f0aaaaaaa')).not.toBe(seedOf('d63e558a2aaaaaaa'));
    });

    it('is the first 28 bits of the sha: a non-negative integer inside jest’s 32-bit signed range', () => {
        expect(seedOf('0000001ffff')).toBe(1);
        expect(seedOf('fffffff0000')).toBe(268_435_455);
    });
});

describe('commitSeed', () => {
    it('takes the CI commit when GITHUB_SHA is set', () => {
        setProcessEnvironment({ GITHUB_SHA: 'abcdef0123456789' });

        expect(commitSeed()).toBe(seedOf('abcdef0123456789'));
    });

    it('takes HEAD of the checkout otherwise', () => {
        setProcessEnvironment({ GITHUB_SHA: undefined });

        const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

        expect(commitSeed()).toBe(seedOf(head));
    });
});
