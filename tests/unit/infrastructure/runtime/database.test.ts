/**
 * `src/infrastructure/runtime/database.ts` — which connect failures are worth retrying.
 */
import mongoose from 'mongoose';
import { logger } from '@infrastructure/adapters/logger';
import {
    JOB_MAX_TIME_MS,
    configureMongoose,
    isPermanentConnectError,
    start,
    startJob,
    stopDatabase
} from '@infrastructure/runtime/database';
import { observeDatabaseCommands } from '@infrastructure/persistence/command-metrics';
import { setEnvironment, withEnvironmentOverrides } from '@tests/environment';

// `connect` is mocked below, so there is no driver client for the real observer to listen to.
jest.mock('@infrastructure/persistence/command-metrics', () => ({
    observeDatabaseCommands: jest.fn()
}));

describe('isPermanentConnectError', () => {
    it.each([
        ['a URI that does not parse', { name: 'MongoParseError' }],
        ['an invalid connection option', { name: 'MongoInvalidArgumentError' }],
        ['credentials the server refuses', { name: 'MongoServerError', code: 18 }]
    ])('gives up at once on %s', (_label, error) => {
        expect(isPermanentConnectError(error)).toBe(true);
    });

    it('keeps retrying a server that is simply not up yet', () => {
        expect(isPermanentConnectError({ name: 'MongoServerSelectionError' })).toBe(false);
    });
});

describe('the per-query time limit', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('sets the configured limit as a Mongoose global, defaulting to 5 s', async () => {
        const setSpy = jest.spyOn(mongoose, 'set');
        await withEnvironmentOverrides({ NODE_MONGO_MAX_TIME_MS: undefined }, () => {
            configureMongoose();
            return Promise.resolve();
        });

        expect(setSpy).toHaveBeenCalledWith('maxTimeMS', 5000);
    });

    it('takes the limit from NODE_MONGO_MAX_TIME_MS', () => {
        setEnvironment({ NODE_MONGO_MAX_TIME_MS: '1234' });
        const setSpy = jest.spyOn(mongoose, 'set');

        configureMongoose();

        expect(setSpy).toHaveBeenCalledWith('maxTimeMS', 1234);
    });

    it('applies it before connecting, in start()', async () => {
        const setSpy = jest.spyOn(mongoose, 'set');
        const connect = jest.spyOn(mongoose, 'connect').mockImplementation(() => {
            expect(setSpy).toHaveBeenCalledWith('maxTimeMS', expect.any(Number));
            return Promise.resolve(mongoose);
        });

        await start();

        expect(connect).toHaveBeenCalledTimes(1);
    });

    it('gives a scheduled job the longer job limit instead', async () => {
        const setSpy = jest.spyOn(mongoose, 'set');
        jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);

        await startJob();

        expect(setSpy).toHaveBeenCalledWith('maxTimeMS', JOB_MAX_TIME_MS);
        expect(JOB_MAX_TIME_MS).toBeGreaterThan(60_000);
    });
});

describe('start', () => {
    it('fails the boot on the first attempt when the configuration is wrong', async () => {
        const connect = jest
            .spyOn(mongoose, 'connect')
            .mockRejectedValue(Object.assign(new Error('bad uri'), { name: 'MongoParseError' }));

        await expect(start()).rejects.toThrow(/not retrying/);
        expect(connect).toHaveBeenCalledTimes(1);
        connect.mockRestore();
    });

    it('turns on command monitoring and starts timing commands once connected', async () => {
        const connect = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);

        await start();

        expect(connect).toHaveBeenCalledWith(expect.any(String), { monitorCommands: true });
        expect(observeDatabaseCommands).toHaveBeenCalledWith(mongoose.connection);
        connect.mockRestore();
    });

    describe('the server-selection limit', () => {
        it('is set when the caller passes one', async () => {
            const connect = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);

            await start(undefined, 5000);

            expect(connect).toHaveBeenCalledWith(expect.any(String), {
                monitorCommands: true,
                serverSelectionTimeoutMS: 5000
            });
            connect.mockRestore();
        });

        it('is left to the driver when the caller passes none, as a scheduled job does', async () => {
            const connect = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);

            await startJob();

            expect(connect).toHaveBeenCalledWith(expect.any(String), { monitorCommands: true });
            connect.mockRestore();
        });

        it.each([
            ['a single-host URI', 'mongodb://db:27017/app?serverSelectionTimeoutMS=1000'],
            [
                'a multi-host URI, in any letter case',
                'mongodb://a:1,b:2/app?w=1&SERVERSELECTIONTIMEOUTMS=1000'
            ]
        ])('is left alone when %s sets its own', async (_label, uri) => {
            setEnvironment({ NODE_DB_URI: uri });
            const connect = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);

            await start(undefined, 5000);

            expect(connect).toHaveBeenCalledWith(uri, { monitorCommands: true });
            connect.mockRestore();
        });

        it('is still set when the URI carries other options only', async () => {
            setEnvironment({ NODE_DB_URI: 'mongodb://a:1,b:2/app?replicaSet=rs0' });
            const connect = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);

            await start(undefined, 5000);

            expect(connect).toHaveBeenCalledWith(expect.any(String), {
                monitorCommands: true,
                serverSelectionTimeoutMS: 5000
            });
            connect.mockRestore();
        });
    });

    describe('autoIndex', () => {
        it('turns autoIndex off before connecting, in production', async () => {
            setEnvironment({ NODE_ENV: 'production' });
            const setSpy = jest.spyOn(mongoose, 'set');
            const connect = jest.spyOn(mongoose, 'connect').mockImplementation(() => {
                /**
                 * Every cron process (a reaper, a sweep) shares this same guard, not only the
                 * ones that boot through `createApp()`'s `boot` — asserted at connect time, since
                 * that's the moment an index would otherwise build.
                 */
                expect(setSpy).toHaveBeenCalledWith('autoIndex', false);
                return Promise.resolve(mongoose);
            });

            await start();

            connect.mockRestore();
            setSpy.mockRestore();
        });

        it('turns autoIndex off when NODE_ENV is unset, like any server', async () => {
            setEnvironment({ NODE_ENV: undefined });
            const setSpy = jest.spyOn(mongoose, 'set');
            const connect = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);

            await start();

            expect(setSpy).toHaveBeenCalledWith('autoIndex', false);
            connect.mockRestore();
            setSpy.mockRestore();
        });

        it('leaves the development default untouched', async () => {
            setEnvironment({ NODE_ENV: 'development' });
            const setSpy = jest.spyOn(mongoose, 'set');
            const connect = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);

            await start();

            expect(setSpy).not.toHaveBeenCalledWith('autoIndex', expect.anything());
            connect.mockRestore();
            setSpy.mockRestore();
        });
    });
});

describe('connection loss logging', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('reports a drop nobody asked for, but not the one stopDatabase causes', async () => {
        jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
        await start();

        mongoose.connection.emit('disconnected');
        expect(warn).toHaveBeenCalledWith('MongoDB connection lost.');

        warn.mockClear();
        jest.spyOn(mongoose, 'disconnect').mockImplementation(() => {
            mongoose.connection.emit('disconnected');
            return Promise.resolve();
        });
        await stopDatabase();

        expect(warn).not.toHaveBeenCalled();
    });
});
