// requires-module: notes
/**
 * @module
 * `mayHoldOnCredential` — the question every credential module asks when somebody makes a key or a
 * token: may this kind of credential hold this rule? Five conditions, each refused on its own.
 *
 * This tier declares no rule carrying a mark, a `stepUp` tier or a platform scope, so the rules
 * below are real ones READ differently: `findRule` answers the real rule with the one field a case
 * needs changed. Who holds a rule is still the real rules' answer.
 */

import type { CredentialKind } from '@types';
import { callerInScope, findRule } from '@kernel/permissions';
import { mayHoldOnCredential } from '@kernel/ability';
import { asManager } from '@tests/callers';

jest.mock('@kernel/permissions', () => {
    const actual = jest.requireActual<typeof import('@kernel/permissions')>('@kernel/permissions');
    /** What each rule below is marked with, on top of what the real rule is. */
    const variants: Record<string, object> = {
        'create:Note': { credential: { notFor: ['api_key'] } },
        'update:Note': { credential: false },
        'delete:Note': { stepUp: 'critical' },
        'read:Translation': { scope: 'platform' },
        'update:Translation': { credential: { notFor: ['api_key', 'personal_token'] } }
    };
    return {
        ...actual,
        findRule: (id: string) => {
            const rule = actual.findRule(id);
            return rule && { ...rule, ...variants[id] };
        }
    };
});

/** A manager, who holds `read`, `create`, `update` and `delete` on `Note` and both `Translation` rules. */
const manager = callerInScope(asManager('manager-1'), 'tenant');

/** The kinds a credential module makes. */
const KINDS: readonly Exclude<CredentialKind, 'session'>[] = ['api_key', 'personal_token'];

describe('mayHoldOnCredential', () => {
    it('reads the marks from the rules this file changed, not from the real ones', () => {
        expect(findRule('create:Note')?.credential).toEqual({ notFor: ['api_key'] });
        expect(findRule('read:Note')?.credential).toBeUndefined();
    });

    it.each(KINDS)('accepts an unmarked tenant rule the maker holds, for %s', (kind) => {
        expect(mayHoldOnCredential('read:Note', kind, manager)).toBe(true);
    });

    it('refuses a rule marked for one kind to that kind, and accepts it for the other', () => {
        expect(mayHoldOnCredential('create:Note', 'api_key', manager)).toBe(false);
        expect(mayHoldOnCredential('create:Note', 'personal_token', manager)).toBe(true);
    });

    it('refuses a rule marked for both kinds to both', () => {
        for (const kind of KINDS)
            expect(mayHoldOnCredential('update:Translation', kind, manager)).toBe(false);
    });

    it.each(KINDS)('refuses a rule marked `credential: false`, for %s', (kind) => {
        expect(mayHoldOnCredential('update:Note', kind, manager)).toBe(false);
    });

    it.each(KINDS)('refuses a rule with a stepUp tier, for %s', (kind) => {
        expect(mayHoldOnCredential('delete:Note', kind, manager)).toBe(false);
    });

    it.each(KINDS)('refuses a platform rule, for %s', (kind) => {
        expect(mayHoldOnCredential('read:Translation', kind, manager)).toBe(false);
    });

    it.each(KINDS)('refuses a rule nobody declares, for %s', (kind) => {
        expect(mayHoldOnCredential('read:Nothing', kind, manager)).toBe(false);
    });

    it.each(KINDS)('refuses a rule its maker does not hold, for %s', (kind) => {
        // A manager holds `read:Note` (their own), never the staff door `readAll:Note`.
        expect(mayHoldOnCredential('readAll:Note', kind, manager)).toBe(false);
    });
});
