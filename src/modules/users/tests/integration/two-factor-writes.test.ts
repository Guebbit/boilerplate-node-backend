/**
 * @module
 * `persistTwoFactorMethods` writes only what the caller changed, per method, in one atomic update
 * — never the whole array as it was loaded. Each case holds two loaded copies of one account and
 * lets them write in turn: the shape of two requests in flight.
 */
import { setupTestDb } from '@tests/setup-test-db';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { accountUserService } from '../../friends/account';
import { versionOf } from '@infrastructure/persistence/versioning';
import { Types } from 'mongoose';
import type { TwoFactorMethodRecord, UserDocument } from '../../model';

setupTestDb();

/** An armed device factor and an armed delivered one, the two shapes an account holds together. */
const ARMED: TwoFactorMethodRecord[] = [
    { method: 'totp', enrolledAt: new Date(), secret: 'ciphertext', lastUsedStep: 10 },
    {
        method: 'email',
        enrolledAt: new Date(),
        codeHash: 'digest',
        codeSentAt: new Date(),
        codeExpiresAt: new Date(Date.now() + 600_000),
        codeAttempts: 1
    }
];

/** One loaded copy of the account, credentials included — what a request holds. */
const load = async (id: string): Promise<UserDocument> => {
    const user = await accountUserService.findByIdWithCredentials(id);
    if (!user) throw new Error('fixture user is missing');
    return user;
};

/** One field of one method's stored entry, read back fresh. */
const field = async (
    id: string,
    method: string,
    key: keyof TwoFactorMethodRecord
): Promise<unknown> => {
    const user = await load(id);
    return user.twoFactorMethods.find((entry) => entry.method === method)?.[key];
};

/**
 * The entry of one method on a loaded copy; a missing one is a broken fixture.
 * @throws {Error} when the fixture has no entry for that method
 */
const entryOf = (user: UserDocument, method: string): TwoFactorMethodRecord => {
    const entry = user.twoFactorMethods.find((candidate) => candidate.method === method);
    if (!entry) throw new Error(`fixture has no ${method} entry`);
    return entry;
};

describe('persistTwoFactorMethods', () => {
    it('leaves a TOTP step another request claimed after this copy was loaded', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: ARMED
        });
        const slow = await load(id);

        const totpId = String(entryOf(slow, 'totp')._id);

        // This request accepts step 11 …
        expect(await accountUserService.claimTotpStep(id, totpId, 11)).toBe(true);
        entryOf(slow, 'totp').lastUsedStep = 11;
        // … and a faster one accepts step 12 before this one gets to write.
        expect(await accountUserService.claimTotpStep(id, totpId, 12)).toBe(true);

        await accountUserService.persistTwoFactorMethods(slow);

        expect(await field(id, 'totp', 'lastUsedStep')).toBe(12);
    });

    it('lets two requests that touch different methods both land, without a lost-race error', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: ARMED
        });
        const first = await load(id);
        const second = await load(id);

        entryOf(first, 'email').codeAttempts = 2;
        entryOf(second, 'totp').secret = 'rotated';
        await accountUserService.persistTwoFactorMethods(first);
        await accountUserService.persistTwoFactorMethods(second);

        expect(await field(id, 'email', 'codeAttempts')).toBe(2);
        expect(await field(id, 'totp', 'secret')).toBe('rotated');
    });

    it('clears a field the caller unset, and only that one', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: ARMED
        });
        const user = await load(id);
        const email = entryOf(user, 'email');

        email.codeHash = undefined;
        email.codeAttempts = undefined;
        await accountUserService.persistTwoFactorMethods(user);

        const after = entryOf(await load(id), 'email');
        expect(after.codeHash).toBeUndefined();
        expect(after.codeAttempts).toBeUndefined();
        expect(after.codeSentAt).toBeInstanceOf(Date);
        expect(after.enrolledAt).toBeInstanceOf(Date);
    });

    it('writes a method added after the copy was loaded, beside the ones already there', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: [ARMED[0]]
        });
        const user = await load(id);

        user.twoFactorMethods.push({ method: 'email', codeHash: 'fresh' });
        await accountUserService.persistTwoFactorMethods(user);

        const reloaded = await load(id);
        expect(reloaded.twoFactorMethods.map((entry) => entry.method)).toEqual(['totp', 'email']);
        expect(entryOf(reloaded, 'email').codeHash).toBe('fresh');
    });

    it('drops only the named method, keeping a concurrent change to the other', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: ARMED
        });
        const remover = await load(id);
        const bystander = await load(id);

        entryOf(bystander, 'email').codeAttempts = 4;
        await accountUserService.persistTwoFactorMethods(bystander);

        remover.twoFactorMethods.splice(
            remover.twoFactorMethods.findIndex((entry) => entry.method === 'totp'),
            1
        );
        await accountUserService.persistTwoFactorMethods(remover, ['totp']);

        const reloaded = await load(id);
        expect(reloaded.twoFactorMethods.map((entry) => entry.method)).toEqual(['email']);
        expect(entryOf(reloaded, 'email').codeAttempts).toBe(4);
    });

    it('drops every method when told "all"', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: ARMED
        });
        const user = await load(id);

        user.twoFactorMethods = [];
        await accountUserService.persistTwoFactorMethods(user, 'all');

        const reloaded = await load(id);
        expect(reloaded.twoFactorMethods).toHaveLength(0);
    });

    it('carries the account-level fields of the same write, in that one update', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: ARMED
        });
        const user = await load(id);
        const epoch = new Date();

        entryOf(user, 'totp').enrolledAt = undefined;
        user.twoFactorBackupCodes = ['digest-a'];
        accountUserService.markSessionsEnded(user, epoch);
        await accountUserService.persistTwoFactorMethods(user);

        const after = await load(id);
        expect(after.twoFactorBackupCodes).toEqual(['digest-a']);
        expect(after.tokensValidAfter).toEqual(epoch);
        expect(entryOf(after, 'totp').enrolledAt).toBeUndefined();
    });

    it('keeps one entry per method when two requests both started the same enrollment', async () => {
        const { id } = await createUser({ twoFactorEnabledAt: new Date().toISOString() });
        const first = await load(id);
        const second = await load(id);

        first.twoFactorMethods.push({ method: 'totp', secret: 'first' });
        second.twoFactorMethods.push({ method: 'totp', secret: 'second' });
        await accountUserService.persistTwoFactorMethods(first);
        await accountUserService.persistTwoFactorMethods(second);

        const reloaded = await load(id);
        expect(reloaded.twoFactorMethods).toHaveLength(1);
        expect(entryOf(reloaded, 'totp').secret).toBe('second');
    });

    it('sends nothing, and moves nothing, when the copy has no change to write', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: ARMED
        });
        const before = await load(id);

        await accountUserService.persistTwoFactorMethods(before);

        const after = await load(id);
        expect(versionOf(after)).toBe(versionOf(before));
        expect(after.updatedAt).toEqual(before.updatedAt);
    });

    it('is not an edit of the account: a real change leaves its version and updatedAt alone', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: ARMED
        });
        const user = await load(id);

        entryOf(user, 'email').codeAttempts = 2;
        await accountUserService.persistTwoFactorMethods(user);

        const after = await load(id);
        expect(versionOf(after)).toBe(versionOf(user));
        expect(after.updatedAt).toEqual(user.updatedAt);
    });

    it('settles the copy, so a second persist does not resend what the first one wrote', async () => {
        const { id } = await createUser({
            twoFactorEnabledAt: new Date().toISOString(),
            twoFactorMethods: ARMED
        });
        const user = await load(id);

        entryOf(user, 'email').codeAttempts = 3;
        await accountUserService.persistTwoFactorMethods(user);
        // Another request moves the counter on; a settled copy must not put its own 3 back.
        const other = await load(id);
        entryOf(other, 'email').codeAttempts = 4;
        await accountUserService.persistTwoFactorMethods(other);
        await accountUserService.persistTwoFactorMethods(user);

        expect(await field(id, 'email', 'codeAttempts')).toBe(4);
    });
});

/** An armed account holding three stored digests. */
const withCodes = () =>
    createUser({
        twoFactorEnabledAt: new Date().toISOString(),
        twoFactorMethods: ARMED,
        twoFactorBackupCodes: ['digest-a', 'digest-b', 'digest-c'],
        twoFactorBackupCodeSalt: 'salt'
    });

/** The stored backup-code digests, read fresh. */
const codesOf = (id: string): Promise<string[]> =>
    load(id).then((user) => [...user.twoFactorBackupCodes]);

describe('spendBackupCode', () => {
    it('lets only one of two copies holding the same code spend it', async () => {
        const { id } = await withCodes();
        const first = await load(id);
        const second = await load(id);

        expect(await accountUserService.spendBackupCode(first, 'digest-a')).toBe(true);
        expect(await accountUserService.spendBackupCode(second, 'digest-a')).toBe(false);

        expect(await codesOf(id)).toEqual(['digest-b', 'digest-c']);
        expect(second.twoFactorBackupCodes).toHaveLength(3);
    });

    it('keeps a code another copy spent from coming back when this copy persists', async () => {
        const { id } = await withCodes();
        const stale = await load(id);
        const spender = await load(id);

        await accountUserService.spendBackupCode(spender, 'digest-a');
        entryOf(stale, 'email').codeAttempts = 2;
        await accountUserService.persistTwoFactorMethods(stale);

        expect(await codesOf(id)).toEqual(['digest-b', 'digest-c']);
    });

    it('settles the copy, so its next persist does not resend the list', async () => {
        const { id } = await withCodes();
        const user = await load(id);
        const other = await load(id);

        await accountUserService.spendBackupCode(user, 'digest-a');
        await accountUserService.spendBackupCode(other, 'digest-b');
        await accountUserService.persistTwoFactorMethods(user);

        expect(await codesOf(id)).toEqual(['digest-c']);
    });
});

/** The derived armed flag of the stored account, read fresh. */
const flagOf = (id: string): Promise<Date | undefined> =>
    load(id).then((user) => user.twoFactorEnabledAt);

/** A freshly minted set, as `confirm` would hand to the write. */
const MINTED = { salt: 'own-salt', digests: ['m-1', 'm-2'] };

describe('the armed flag and the first backup-code set', () => {
    it('is derived from the stored entries: two copies removing different factors leave it off', async () => {
        const { id } = await withCodes();
        const first = await load(id);
        const second = await load(id);

        first.twoFactorMethods.shift();
        second.twoFactorMethods.pop();
        await accountUserService.persistTwoFactorWrite(first, {
            dropped: ['totp'],
            discardCodesIfDisarmed: true
        });
        await accountUserService.persistTwoFactorWrite(second, {
            dropped: ['email'],
            discardCodesIfDisarmed: true
        });

        expect(await flagOf(id)).toBeUndefined();
        expect(await codesOf(id)).toEqual([]);
        const stored = await load(id);
        expect(stored.twoFactorBackupCodeSalt).toBeUndefined();
    });

    it('keeps the flag set when a stale copy arms a factor beside one another copy armed', async () => {
        const { id } = await createUser({
            twoFactorMethods: [{ method: 'totp', secret: 'pending' }]
        });
        const restarter = await load(id);
        const confirmer = await load(id);

        entryOf(confirmer, 'totp').enrolledAt = new Date();
        await accountUserService.persistTwoFactorWrite(confirmer);
        // The restarter never saw the arming; its write touches the entry's secret only.
        entryOf(restarter, 'totp').secret = 'again';
        await accountUserService.persistTwoFactorWrite(restarter);

        expect(await flagOf(id)).toBeInstanceOf(Date);
    });

    it('keeps the date of an account that was already armed', async () => {
        const armedAt = new Date('2026-01-01T00:00:00Z');
        const { id } = await createUser({
            twoFactorEnabledAt: armedAt.toISOString(),
            twoFactorMethods: ARMED
        });
        const user = await load(id);

        entryOf(user, 'email').codeAttempts = 2;
        await accountUserService.persistTwoFactorWrite(user);

        expect(await flagOf(id)).toEqual(armedAt);
    });

    it('stores one first set between two arming copies, and tells each which one landed', async () => {
        const { id } = await createUser({
            twoFactorMethods: [
                { method: 'totp', secret: 's' },
                { method: 'email', codeHash: 'h' }
            ]
        });
        const first = await load(id);
        const second = await load(id);

        entryOf(first, 'totp').enrolledAt = new Date();
        entryOf(second, 'email').enrolledAt = new Date();
        const one = await accountUserService.persistTwoFactorWrite(first, { mintCodes: MINTED });
        const two = await accountUserService.persistTwoFactorWrite(second, {
            mintCodes: { salt: 'other-salt', digests: ['x-1'] }
        });

        expect(one.backupCodeSalt).toBe('own-salt');
        expect(two.backupCodeSalt).toBe('own-salt');
        expect(await codesOf(id)).toEqual(['m-1', 'm-2']);
        expect(second.twoFactorBackupCodes).toEqual([]);
    });

    it('does not mint a set for an account with no armed entry', async () => {
        const { id } = await createUser({ twoFactorMethods: [{ method: 'totp', secret: 's' }] });
        const user = await load(id);

        entryOf(user, 'totp').secret = 'again';
        await accountUserService.persistTwoFactorWrite(user, { mintCodes: MINTED });

        expect(await codesOf(id)).toEqual([]);
    });

    it('keeps the codes of a factor restarted mid-way, since only a deliberate end discards them', async () => {
        const { id } = await withCodes();
        const user = await load(id);

        entryOf(user, 'totp').enrolledAt = undefined;
        entryOf(user, 'email').enrolledAt = undefined;
        await accountUserService.persistTwoFactorMethods(user);

        expect(await flagOf(id)).toBeUndefined();
        expect(await codesOf(id)).toEqual(['digest-a', 'digest-b', 'digest-c']);
    });
});

/** The write a swap asks for, with the cut-offs of a ten-minute-old window. */
const swapFor = (pendingId: Types.ObjectId, overrides: { notBefore?: Date } = {}) => ({
    pendingId: String(pendingId),
    notBefore: new Date(Date.now() - 600_000),
    step: 42,
    epoch: new Date(),
    ...overrides
});

/** An armed account with a replace waiting, started `ageMs` ago. */
const withPending = async (ageMs = 1000) => {
    const { id } = await createUser({
        twoFactorEnabledAt: new Date().toISOString(),
        twoFactorMethods: ARMED
    });
    const pendingId = new Types.ObjectId();
    const user = await load(id);
    await accountUserService.setPendingAuthenticator(
        user,
        { _id: pendingId, secret: 'new-ciphertext' },
        new Date(Date.now() - ageMs)
    );
    return { id, pendingId, user: await load(id) };
};

describe('setPendingAuthenticator', () => {
    it('parks nothing beside an app that was removed meanwhile', async () => {
        const { id, user } = await withPending();
        await userRepository.updateMany(
            { _id: id },
            {
                $unset: { pendingAuthenticator: '' },
                $pull: { twoFactorMethods: { method: 'totp' } }
            }
        );

        await expect(
            accountUserService.setPendingAuthenticator(
                user,
                { _id: new Types.ObjectId(), secret: 'x' },
                new Date()
            )
        ).rejects.toThrow();
        const after = await load(id);
        expect(after.pendingAuthenticator).toBeUndefined();
    });
});

describe('swapAuthenticator', () => {
    it('replaces the armed app with the pending one: its id, its secret, the matched step', async () => {
        const { id, pendingId, user } = await withPending();

        const outcome = await accountUserService.swapAuthenticator(user, swapFor(pendingId));

        expect(outcome?.enabledAt).toEqual(expect.any(Date));
        const after = await load(id);
        const app = entryOf(after, 'totp');
        expect(app).toMatchObject({ secret: 'new-ciphertext', lastUsedStep: 42 });
        expect(String(app._id)).toBe(String(pendingId));
        expect(after.pendingAuthenticator).toBeUndefined();
        expect(after.tokensValidAfter).toEqual(expect.any(Date));
        // The other factor is untouched.
        expect(entryOf(after, 'email').codeHash).toBe('digest');
    });

    it('writes nothing for a pending id that is not the one waiting', async () => {
        const { id, user } = await withPending();

        const outcome = await accountUserService.swapAuthenticator(
            user,
            swapFor(new Types.ObjectId())
        );

        expect(outcome).toBeUndefined();
        expect(entryOf(await load(id), 'totp').secret).toBe('ciphertext');
    });

    it('writes nothing for a pending secret older than the cut-off', async () => {
        const { id, pendingId, user } = await withPending(11 * 60_000);

        const outcome = await accountUserService.swapAuthenticator(user, swapFor(pendingId));

        expect(outcome).toBeUndefined();
        expect(entryOf(await load(id), 'totp').secret).toBe('ciphertext');
    });

    it('swaps a pending secret just under the cut-off', async () => {
        const { id, pendingId, user } = await withPending(10 * 60_000 - 5000);

        const outcome = await accountUserService.swapAuthenticator(user, swapFor(pendingId));

        expect(outcome).toBeDefined();
        const after = await load(id);
        expect(String(entryOf(after, 'totp')._id)).toBe(String(pendingId));
    });

    it('arms nothing when the app was removed after the replace started', async () => {
        const { id, pendingId, user } = await withPending();
        await userRepository.updateMany(
            { _id: id },
            { $pull: { twoFactorMethods: { method: 'totp' } } }
        );

        const outcome = await accountUserService.swapAuthenticator(user, swapFor(pendingId));

        expect(outcome).toBeUndefined();
        const after = await load(id);
        expect(after.twoFactorMethods.some((entry) => entry.method === 'totp')).toBe(false);
        expect(after.pendingAuthenticator).toBeDefined();
    });

    it('writes nothing for a pending secret started before the session epoch', async () => {
        const { id, pendingId, user } = await withPending();
        await accountUserService.bumpSessionEpoch(id, new Date(Date.now() + 60_000));

        const outcome = await accountUserService.swapAuthenticator(user, swapFor(pendingId));

        expect(outcome).toBeUndefined();
        expect(entryOf(await load(id), 'totp').secret).toBe('ciphertext');
    });

    it('lets a stale claim on the swapped-out entry mark nothing on the new one', async () => {
        const { id, pendingId, user } = await withPending();
        const oldId = String(entryOf(user, 'totp')._id);
        await accountUserService.swapAuthenticator(user, swapFor(pendingId));

        expect(await accountUserService.claimTotpStep(id, oldId, 99)).toBe(false);
        expect(await field(id, 'totp', 'lastUsedStep')).toBe(42);
    });
});
