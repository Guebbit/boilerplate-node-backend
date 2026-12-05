/**
 * @module
 * The totals other modules add to the overview: what `readFigures` answers for none, a zero, a
 * rejection and a synchronous throw. The keys and numbers belong to the modules, and are tested there.
 */

import { logger } from '@infrastructure/adapters/logger';
import { readFigures, setFigures } from '../../services/figures';

jest.mock('@infrastructure/adapters/logger', () => ({
    __esModule: true,
    logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
}));

describe('readFigures', () => {
    beforeEach(() => jest.clearAllMocks());

    afterEach(() => setFigures({}));

    it('answers nothing, not an empty list, when no module registered one', async () => {
        await expect(readFigures()).resolves.toBeUndefined();
    });

    it('answers a zero as a value, in registration order', async () => {
        setFigures({ ['a.none']: () => Promise.resolve(0), ['b.some']: () => Promise.resolve(7) });

        await expect(readFigures()).resolves.toEqual([
            { key: 'a.none', value: 0 },
            { key: 'b.some', value: 7 }
        ]);
    });

    it('answers a rejected or throwing figure without a value, logs it, and still reads the others', async () => {
        setFigures({
            ['a.rejects']: () => Promise.reject(new Error('mongod killed the query')),
            ['b.throws']: () => {
                throw new Error('thrown before any promise');
            },
            ['c.fine']: () => Promise.resolve(3)
        });

        const answer = await readFigures();

        expect(answer).toEqual([
            { key: 'a.rejects' },
            { key: 'b.throws' },
            { key: 'c.fine', value: 3 }
        ]);
        // `{ key }` has no `value` member at all: absent is not zero.
        expect(answer?.[0]).not.toHaveProperty('value');
        expect(logger.error).toHaveBeenCalledTimes(2);
        expect(logger.error).toHaveBeenCalledWith(
            expect.objectContaining({ figure: 'a.rejects', error: expect.any(Error) })
        );
        expect(logger.error).toHaveBeenCalledWith(expect.objectContaining({ figure: 'b.throws' }));
    });
});
