/**
 * @module
 * What `notifications` adds to the sweeps' world: one unread notification of the account the sweep
 * runs as, for every `/notifications/...` path.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { createNotification } from './factories';

/** An own message, unread, owned by the account the sweep runs as. */
export const specWorld: SpecWorldContribution = {
    key: 'notificationId',
    seed: (owner) =>
        createNotification({ userId: String(owner._id) }).then((row) => String(row._id)),
    pathPrefixes: [/^\/notifications\//],
    personalData: 'notifications'
};
