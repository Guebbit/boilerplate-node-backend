// requires-module: notes
/**
 * @module
 * The owner cap of a personal token: what a request holds is the token's rules intersected with
 * what its owner holds NOW, plus the guest baseline, applied in `callerInScope` so a guard
 * (`callerForSubject`) and a read (`accessibleFilter`) rebuilding the caller agree.
 *
 * Every expected rule list is written out by hand. A manager's own rules are
 * `read`, `create`, `update` and `delete` on `Note`; an administrator adds the three staff doors.
 */

import type { AuthContext } from '@types';
import { accessibleFilter } from '@kernel/access/query';
import { AUDIENCE_ROLES, callerForSubject, callerInScope, keysInScope } from '@kernel/permissions';
import { asAdmin, asCustomer, asManager } from '@tests/callers';

/** The owner's context as `getAuth` builds it for a token: never a fresh login, rules carried. */
const tokenOf = (owner: AuthContext, tokenRules: readonly string[]): AuthContext => ({
    ...owner,
    authTime: 0,
    amr: [],
    tokenRules
});

/** The guest rules every caller holds; a tier may declare some (core's `read:Locale`). */
const guestRules = new Set(keysInScope(null, 'tenant'));

/** A rule list, order-free, without the guest rules. */
const sorted = (rules: readonly string[]): string[] =>
    [...rules].filter((rule) => !guestRules.has(rule)).toSorted();

describe('the owner cap in callerInScope', () => {
    it('holds exactly the token rules its owner holds, and none of the owner others', () => {
        const caller = callerInScope(
            tokenOf(asManager('m-1'), ['read:Note', 'create:Note']),
            'tenant'
        );

        // The manager also holds `update:Note` and `delete:Note`: they do not leak in.
        expect(sorted(caller.permissions)).toEqual(['create:Note', 'read:Note']);
    });

    it('holds nothing of a rule the token names and its owner lost', () => {
        const whileManager = callerInScope(tokenOf(asManager('o-1'), ['read:Note']), 'tenant');
        const afterDemotion = callerInScope(tokenOf(asCustomer('o-1'), ['read:Note']), 'tenant');

        expect(sorted(whileManager.permissions)).toEqual(['read:Note']);
        expect(sorted(afterDemotion.permissions)).toEqual([]);
    });

    it('holds nothing of a rule its owner holds and the token does not name', () => {
        const caller = callerInScope(tokenOf(asAdmin('a-1'), ['readAll:Note']), 'tenant');

        expect(sorted(caller.permissions)).toEqual(['readAll:Note']);
    });

    it('takes a staff rule away while the owner has no authenticator app, and gives it back with one', () => {
        const armed = tokenOf(asAdmin('a-1'), ['readAll:Note']);
        const unarmed = { ...armed, authenticatorArmed: false };

        expect(sorted(callerInScope(armed, 'tenant').permissions)).toEqual(['readAll:Note']);
        expect(sorted(callerInScope(unarmed, 'tenant').permissions)).toEqual([]);
    });

    it('holds nothing at all with an empty rule list, rather than falling back to the owner', () => {
        const caller = callerInScope(tokenOf(asAdmin('a-1'), []), 'tenant');

        expect(sorted(caller.permissions)).toEqual([]);
    });

    it('keeps the guest rules, which every credential holds whatever its owner lost', () => {
        const guest = jest.replaceProperty(AUDIENCE_ROLES.guest, 'permissions', [
            'read:Translation'
        ]);
        try {
            const demoted = callerInScope(tokenOf(asCustomer('o-1'), ['read:Note']), 'tenant');
            const manager = callerInScope(tokenOf(asManager('m-1'), ['read:Note']), 'tenant');

            expect(demoted.permissions).toContain('read:Translation');
            expect(manager.permissions).toContain('read:Translation');
            expect(manager.permissions).toContain('read:Note');
            expect(demoted.permissions).not.toContain('read:Note');
        } finally {
            guest.restore();
        }
    });

    it('holds nothing in the platform scope, even when the platform role lists the rule the token names', () => {
        // `admin` is a tenant role; naming it as the platform role is only a way to put its rules in the list.
        const owner = { ...asManager('m-1'), roles: { tenant: 'manager', platform: 'admin' } };
        const asSession = callerInScope(owner, 'platform');
        const asToken = callerInScope(tokenOf(owner, ['read:Note']), 'platform');

        expect(sorted(asSession.permissions)).toContain('read:Note');
        expect(sorted(asToken.permissions)).toEqual([]);
    });

    it('leaves a session whole: no token rules, no cap', () => {
        const caller = callerInScope(asManager('m-1'), 'tenant');

        // The Note and Translation rules only: a tier adds the rules of its own modules.
        expect(
            sorted(caller.permissions.filter((rule) => /:(?:Note|Translation)$/.test(rule)))
        ).toEqual([
            'create:Note',
            'delete:Note',
            'read:Note',
            'read:Translation',
            'update:Note',
            'update:Translation'
        ]);
    });
});

describe('the cap reaches every way a request rebuilds its caller', () => {
    it('callerForSubject: the owner who lost the rule no longer holds it for the subject', () => {
        const whileManager = callerForSubject(tokenOf(asManager('o-1'), ['read:Note']), 'Note');
        const afterDemotion = callerForSubject(tokenOf(asCustomer('o-1'), ['read:Note']), 'Note');

        expect(sorted(whileManager.permissions)).toEqual(['read:Note']);
        expect(sorted(afterDemotion.permissions)).toEqual([]);
    });

    it('accessibleFilter: the same token reads its owner’s rows, then nothing once the owner lost the rule', () => {
        const OWNER = '507f1f77bcf86cd799439011';
        const whileManager = accessibleFilter(tokenOf(asManager(OWNER), ['read:Note']), 'Note');
        const afterDemotion = accessibleFilter(tokenOf(asCustomer(OWNER), ['read:Note']), 'Note');

        expect(JSON.stringify(whileManager)).toContain(OWNER);
        expect(afterDemotion).toEqual({ $expr: { $eq: [0, 1] } });
    });

    it('accessibleFilter: a token that names only the own-rows door is not widened to the staff door', () => {
        const OWNER = '507f1f77bcf86cd799439011';
        const filter = accessibleFilter(tokenOf(asAdmin(OWNER), ['read:Note']), 'Note', 'readAll');

        expect(filter).toEqual({ $expr: { $eq: [0, 1] } });
    });
});
