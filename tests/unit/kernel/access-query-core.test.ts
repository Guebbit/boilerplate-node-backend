// requires-module: example
/**
 * @module
 * `accessibleFilter` on core subjects — the twin of `access-query.test.ts`, proving the same
 * branches with `Example` and `User` rows so they survive a strip of the shop modules.
 *
 * Same rule, different sample: the shop original keeps the catalogue and order cases.
 */

import { accessibleFilter, accessibleFilterFor, hasAnonymousReadScope } from '@kernel/access/query';
import { Types } from 'mongoose';
import { asAdmin, asCustomer, asManager, asOperator, callerAs } from '../../support/callers';

/** An owner id, as the string a caller carries. */
const OWNER = '507f1f77bcf86cd799439011';

describe('accessibleFilter on core subjects', () => {
    it('narrows nothing for a role that reads everything', () => {
        // `{}` rather than `undefined`: "no conditions" and "no rules" must not look alike.
        expect(accessibleFilter(asAdmin(), 'Example', 'display')).toEqual({});
    });

    it('narrows an owner-scope read to the caller’s own rows', () => {
        // A manager authors examples of their own: the condition rides into the query.
        const filter = accessibleFilter(asManager(OWNER), 'Example');

        // The owner is an ObjectId, not the caller's string: a string would silently match nothing.
        expect(filter).toEqual({ userId: new Types.ObjectId(OWNER) });
    });

    it('matches nothing for a caller with no rule for the subject', () => {
        // CASL's EMPTY_RESULT_QUERY: no rule fails closed rather than producing no filter at all.
        expect(accessibleFilter(asCustomer(), 'Example')).toEqual({
            $expr: { $eq: [0, 1] }
        });
    });

    it('matches nothing for an anonymous caller reading somebody’s rows', () => {
        expect(accessibleFilter(undefined, 'Example')).toEqual({ $expr: { $eq: [0, 1] } });
    });

    it('drops the tenant discriminator, which this deployment does not store', () => {
        // A conditioned filter, so a tenant clause would show: the admin's `{}` could not fail.
        expect(JSON.stringify(accessibleFilter(asManager(OWNER), 'Example'))).not.toContain(
            'tenantId'
        );
    });

    it('answers a write action from the same rules as a read', () => {
        expect(accessibleFilter(asAdmin(), 'Example', 'admin')).toEqual({});
        expect(accessibleFilter(asCustomer(), 'Example', 'admin')).toEqual({
            $expr: { $eq: [0, 1] }
        });
    });

    it('narrows the platform operator like a customer: never a reader of one shop’s rows', () => {
        expect(accessibleFilter(asOperator(OWNER), 'Example')).toEqual({
            $expr: { $eq: [0, 1] }
        });
    });
});

describe('accessibleFilterFor on core subjects', () => {
    it('compiles a caller holding a bare key to no restriction', () => {
        expect(accessibleFilterFor(callerAs('admin'), 'Example', 'display')).toEqual({});
    });

    it('answers a caller exactly as the session it came from', () => {
        expect(accessibleFilterFor(callerAs('customer'), 'Example')).toEqual(
            accessibleFilter(asCustomer(), 'Example')
        );
    });

    it('reads as a guest when there is no caller', () => {
        expect(accessibleFilterFor(undefined, 'Example')).toEqual(
            accessibleFilter(undefined, 'Example')
        );
    });
});

/** A module's own scope function, the signature `hasAnonymousReadScope` expects. */
const exampleScope = (context?: Parameters<typeof accessibleFilter>[0]) =>
    accessibleFilter(context, 'Example', 'display');

/** The 'read' twin of {@link exampleScope}: the rows a caller owns. */
const ownRows = (context?: Parameters<typeof accessibleFilter>[0]) =>
    accessibleFilter(context, 'Example');

describe('hasAnonymousReadScope on core subjects', () => {
    it('is true for anonymous compared against itself', () => {
        expect(hasAnonymousReadScope(exampleScope, undefined)).toBe(true);
    });

    it('is true for a role that reads exactly what a guest reads', () => {
        // A customer holds no key on Example: both resolve to "nothing".
        expect(hasAnonymousReadScope(exampleScope, asCustomer())).toBe(true);
    });

    it('is false for a role that reads more than a guest', () => {
        expect(hasAnonymousReadScope(exampleScope, asAdmin())).toBe(false);
    });

    it('is false for a role whose filter merely DIFFERS from anonymous, not just widens it', () => {
        // A manager reads their OWN rows where a guest reads none: neither is a superset.
        expect(hasAnonymousReadScope(ownRows, asManager(OWNER))).toBe(false);
    });
});
