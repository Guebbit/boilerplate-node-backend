// requires-module: access, observability, locales
/**
 * @module
 * The authorization assertions that name a rule only one module declares.
 *
 * Split from `permissions.test.ts`: each case needs a rule or a role of `access`, `observability`
 * or `locales`, which a build that leaves them out does not carry.
 */

import { AUDIENCE_ROLES, keysInScope, PRESET_ROLES } from '@kernel/permissions';

describe('the real shared authorization files', () => {
    it('gives the guest audience a rule', () => {
        expect(AUDIENCE_ROLES.guest.permissions.length).toBeGreaterThan(0);
    });
});

/**
 * What protects people is a rule, not a rank: `assign:Role`, held by the administrator and by
 * nobody else. A staff role is only a list of sets.
 */
describe('role management', () => {
    it('is held by admin and the system actor that aliases it, and by no other role', () => {
        const holders = PRESET_ROLES.filter((role) => role.permissions.includes('assign:Role'));

        expect(holders.map((role) => role.name)).toEqual(['admin', 'system']);
    });
});

describe('the audience of a caller', () => {
    it('gives a platform caller no shop rule from its audience', () => {
        expect(keysInScope('operator', 'platform', 'customer')).toEqual([
            'read:ObservabilitySnapshot'
        ]);
    });
});
