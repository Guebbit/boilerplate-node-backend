/**
 * `findByIdRaw` (`persistence/create-repository`) against a real database.
 *
 * The factory's unit test mocks the model, so it cannot say what the stored copy really looks
 * like: a snapshot embedded in another document must keep its `_id` and must not pass through the
 * repository's `transform`. A scratch model carries the property, so it is the factory's, not any
 * one module's.
 */
import { model, Schema, Types, type Document } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { createRepository, type Wire } from '@infrastructure/persistence/create-repository';

setupTestDb();

/** A document with one scalar. */
interface Probe extends Document {
    /** The stored value. */
    name: string;
}

/** A throwaway model, so the persistence helper is tested without a module. */
const probeModel = model<Probe>('FindByIdRawProbe', new Schema<Probe>({ name: String }));

/** A throwaway repository whose transform renames `_id`: a read that used it would lose the `_id`. */
const probes = createRepository<Probe, Wire<Probe>>(probeModel, {
    transform: ({ _id, ...rest }: Record<string, unknown>) => ({ ...rest, renamed: _id }),
    searchable: { exact: {}, sortable: { name: 'name' } }
});

describe('findByIdRaw', () => {
    it('returns the stored row with its _id and without the repository transform', async () => {
        const stored = await probeModel.create({ name: 'kept' });

        const raw = await probes.findByIdRaw(String(stored._id));

        expect(raw?._id).toEqual(stored._id);
        expect(raw).toMatchObject({ name: 'kept' });
        expect(raw).not.toHaveProperty('renamed');
    });

    it('answers null for an id nobody stored', async () => {
        expect(await probes.findByIdRaw(String(new Types.ObjectId()))).toBeNull();
    });
});
