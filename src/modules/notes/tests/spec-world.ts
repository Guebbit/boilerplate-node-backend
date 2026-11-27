/**
 * @module
 * What `note` adds to the sweeps' world: a stored note for the translation paths that name
 * an entity of kind `note`. `note` is the translatable entity every checkout keeps, so those
 * paths resolve to a real row whichever shop modules are deployed.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { createNote } from './factories';

/** A stored note owned by the account the sweep runs as. */
export const specWorld: SpecWorldContribution = {
    key: 'noteId',
    seed: (owner) => createNote({ userId: String(owner._id) }).then((row) => String(row._id)),
    pathPrefixes: [/^\/locales\/translations\//, /^\/notes\//],
    // The translation paths name the entity kind, and the seeded row is a note.
    literals: { entityType: 'note' },
    personalData: 'notes'
};
