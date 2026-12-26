/**
 * @module
 * Invariants of the `REVOCATION` table that no single cause's test would notice breaking.
 */

import { REVOCATION, announces, type RevocationCause } from '../../domain/revocation';

/** Every cause in the table. */
const CAUSES = Object.keys(REVOCATION) as RevocationCause[];

describe('the revocation table', () => {
    it('announces exactly the causes that also revoke the personal tokens of the person (and their keys, but for a password change)', () => {
        expect(CAUSES.filter(announces).toSorted()).toEqual([
            'email-change-undo',
            'logout-all',
            'password-change',
            'password-reset'
        ]);
    });

    it('purges the pending one-time links and challenges for exactly the credential changes', () => {
        expect(CAUSES.filter((cause) => REVOCATION[cause].pending).toSorted()).toEqual([
            'deactivation',
            'deletion-scheduled',
            'email-change-confirm',
            'email-change-undo',
            'password-change',
            'password-reset'
        ]);
    });

    it('has a caller that keeps its session ride the epoch in its own write', () => {
        const keepers = CAUSES.filter((cause) => REVOCATION[cause].callerKeeps);

        expect(keepers.filter((cause) => REVOCATION[cause].epoch !== 'with-write')).toEqual([]);
    });

    it('announces to a caller that keeps its session only for a password change, whose caller proved the old password', () => {
        const keepers = CAUSES.filter((cause) => REVOCATION[cause].callerKeeps);

        expect(keepers.filter((cause) => REVOCATION[cause].announce)).toEqual(['password-change']);
    });

    it('limits one cause to a single session mode: refresh-token reuse, which only `jwt` has', () => {
        expect(CAUSES.filter((cause) => REVOCATION[cause].modes === 'jwt')).toEqual([
            'refresh-reuse'
        ]);
    });
});
