/**
 * `reencryptOf` (`infrastructure/security/reencrypt`) against a real database.
 *
 * What a run reports rests on what the database says it matched and changed, which no mocked model
 * can say. A scratch model carries the secret, so the engine is under test and no module's walk.
 */
import { model, Schema, Types, type Document } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { reencryptOf, type ReencryptSpec } from '@infrastructure/security/reencrypt';
import {
    encryptVersionedSecret,
    keyVersionOf,
    type SecretBinding,
    type VersionedKey
} from '@infrastructure/security/versioned-secret';

setupTestDb();

/** A document with one encrypted value. */
interface Probe extends Document {
    /** The stored ciphertext. */
    secret: string;
}

/** A throwaway model, so the engine is tested without a module. */
const probeModel = model<Probe>('ReencryptProbe', new Schema<Probe>({ secret: String }));

/** The key being retired. */
const OLD_KEY: VersionedKey = { version: 'old', key: 'old-key-material' };

/** The ring after a rotation: the new key first, the old one kept to decrypt. */
const RING: VersionedKey[] = [{ version: 'new', key: 'new-key-material' }, OLD_KEY];

/** What a probe's secret is bound to. */
const bindingOf = (id: Types.ObjectId): SecretBinding => ({
    purpose: 'pii',
    aad: `probes:secret:${String(id)}`
});

/** A ciphertext under the old key; a new one on every call. */
const sealedOld = (id: Types.ObjectId): string =>
    encryptVersionedSecret('a secret', [OLD_KEY], bindingOf(id));

/**
 * Stores two documents under the old key.
 *
 * @returns the rows as stored, and a job that reads the second one as it stood before an edit
 */
const seed = async () => {
    const ids = [new Types.ObjectId(), new Types.ObjectId()];
    const rows = ids.map((_id) => ({ _id, secret: sealedOld(_id) }));
    await probeModel.create(rows);
    const spec: ReencryptSpec<Probe> = {
        ring: RING,
        fieldsOf: ({ _id, secret }) => [
            {
                path: 'secret',
                stored: _id.equals(ids[1]) ? sealedOld(_id) : secret,
                binding: bindingOf(_id),
                label: 'probes.secret'
            }
        ]
    };
    return { rows, spec };
};

describe('reencryptOf', () => {
    it('counts what the database changed, and what an edit got to first', async () => {
        const { rows, spec } = await seed();

        const report = await reencryptOf(probeModel)(spec);

        expect(report).toMatchObject({ rewritten: 1, skipped: 1 });
        const [moved, edited] = await probeModel.find().sort({ _id: 1 }).lean();
        expect(keyVersionOf(moved.secret)).toBe('new');
        expect(edited.secret).toBe(rows[1].secret);
    });

    it('counts nothing on a dry run', async () => {
        const { spec } = await seed();

        const report = await reencryptOf(probeModel)(spec, true);

        expect(report).toMatchObject({ rewritten: 0, skipped: 0 });
    });
});
