/**
 * @module
 * `ownOrderFlag` in `src/modules/orders/services/own-order.ts`: the audit metadata of a money step
 * taken by the order's own buyer. No mocks, no database.
 */

import { callerContextAs } from '@tests/callers';
import { systemCallerContext } from '@kernel/permissions';
import { ownOrderFlag } from '../../services/own-order';

describe('ownOrderFlag', () => {
    it('flags the caller’s own order, and only that', () => {
        const me = callerContextAs('admin', 'me');

        expect(ownOrderFlag(me, 'me')).toEqual({ ownOrder: true });
        expect(ownOrderFlag(me, 'someone-else')).toEqual({});
        expect(ownOrderFlag(me, undefined)).toEqual({});
        expect(ownOrderFlag(undefined, 'me')).toEqual({});
        expect(ownOrderFlag(systemCallerContext('Locale'), 'system')).toEqual({});
    });
});
