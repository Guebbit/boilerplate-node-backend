/**
 * @module
 * What `notes` adds to the sweeps' world: a stored note for the paths that name one.
 *
 * @see docs/build/module-removal.md#what-to-clean-up-by-hand
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { createNote } from './factories';

/** A stored note owned by the account the sweep runs as. */
export const specWorld: SpecWorldContribution = {
    key: 'noteId',
    seed: (owner) => createNote({ userId: owner.id }).then((row) => String(row._id)),
    pathPrefixes: [/^\/notes\//],
    personalData: 'notes'
};
