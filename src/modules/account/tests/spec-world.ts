/**
 * @module
 * What `account` adds to the sweeps' world: a live session of the account the sweep runs as, for
 * `{sessionId}` and every `/account/sessions` path.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import { randomUUID } from 'node:crypto';
import type { SpecWorldContribution } from '@tests/spec-world';
import { plantSession } from './factories';

/** A second session besides the one the sweep signs in with, so revoking it leaves the caller in. */
export const specWorld: SpecWorldContribution = {
    key: 'sessionId',
    seed: (owner) =>
        plantSession(String(owner._id), randomUUID()).then((row) => String(row.familyId)),
    parameters: ['sessionId'],
    pathPrefixes: [/^\/account\/sessions\//],
    personalData: 'sessions'
};
