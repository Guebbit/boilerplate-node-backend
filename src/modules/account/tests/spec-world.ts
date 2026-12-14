/**
 * @module
 * What `account` adds to the sweeps' world: a live session of the account the sweep runs as, for
 * `{sessionId}` and every `/account/sessions` path.
 *
 * @see docs/build/module-removal.md#what-to-clean-up-by-hand
 */
import { randomUUID } from 'node:crypto';
import type { SpecWorldContribution } from '@tests/spec-world';
import { getSessionMode } from '../session/config';
import { plantSession } from './factories';

/**
 * A second session besides the one the sweep signs in with, so revoking it leaves the caller in.
 * Planted in the mode the suite runs in: the session list and revocation only look at that mode's rows.
 */
export const specWorld: SpecWorldContribution = {
    key: 'sessionId',
    seed: (owner) =>
        plantSession(owner.id, randomUUID(), { mode: getSessionMode() }).then((row) =>
            String(row.familyId)
        ),
    parameters: ['sessionId'],
    pathPrefixes: [/^\/account\/sessions\//],
    personalData: 'sessions'
};
