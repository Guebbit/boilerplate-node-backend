/**
 * `startInProcessMongod` retries once when the library's chosen port was taken in between.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { asStub } from '@tests/stub';
import { startInProcessMongod } from '@scenarios/support/ephemeral-mongod';

/** What the library rejects with when its chosen port was taken. */
const PORT_TAKEN = new Error('Port "41035" already in use');

/** A stand-in server: only the two members the adapter reads. */
const fakeServer = { getUri: () => 'mongodb://127.0.0.1:1/', stop: () => Promise.resolve() };

afterEach(() => {
    jest.restoreAllMocks();
});

describe('startInProcessMongod port race', () => {
    it('retries once and returns the second server', async () => {
        const create = jest
            .spyOn(MongoMemoryReplSet, 'create')
            .mockRejectedValueOnce(PORT_TAKEN)
            .mockResolvedValueOnce(asStub<MongoMemoryReplSet>(fakeServer));

        const started = await startInProcessMongod(undefined);

        expect(started.uri).toBe('mongodb://127.0.0.1:1/');
        expect(create).toHaveBeenCalledTimes(2);
    });

    it('exits when the retry fails too', async () => {
        const create = jest.spyOn(MongoMemoryReplSet, 'create').mockRejectedValue(PORT_TAKEN);
        const exit = jest
            .spyOn(process, 'exit')
            .mockImplementation((() => undefined) as () => never);

        await startInProcessMongod(undefined);

        expect(create).toHaveBeenCalledTimes(2);
        expect(exit).toHaveBeenCalledWith(1);
    });

    it('does not retry another failure', async () => {
        const create = jest
            .spyOn(MongoMemoryReplSet, 'create')
            .mockRejectedValue(new Error('boom'));
        jest.spyOn(process, 'exit').mockImplementation((() => undefined) as () => never);

        await startInProcessMongod(undefined);

        expect(create).toHaveBeenCalledTimes(1);
    });
});
