/**
 * @module
 * The `notes` module's slice of the demo dataset: a few notes in each status, so its screens
 * open on something. Deleting the module deletes this file with it.
 *
 * @see docs/build/demo-profile.md#how-a-scenario-is-built
 */

import { Types } from 'mongoose';
import { NoteStatus } from '@types';
import { SEED_ADMIN_ID, SEED_EDITOR_ID } from '@scenarios/accounts';
import { type SeedOutcome, insertIfAbsent } from '@scenarios/seed';
import { makeNote, type PinnedNote } from '@modules/notes/factories';
import { noteRepository } from '@modules/notes/repository';

/** The pinned ids, so a journey or a screenshot can name a row rather than search for it. */
const SEED_NOTE_IDS = {
    editorPublished: '65e1a0000000000000000e01',
    editorDraft: '65e1a0000000000000000e02',
    editorArchived: '65e1a0000000000000000e03',
    adminPublished: '65e1a0000000000000000e04'
} as const;

/**
 * The seeded notes: the editor holds one per status (so a list shows all three), and the
 * admin one published, so the public door has something to read.
 */
const noteFixtures: PinnedNote[] = [
    {
        ...makeNote({
            userId: SEED_EDITOR_ID,
            title: 'Training a puppy to sit',
            body: 'Start with a treat, hold it above the nose, and wait. Reward the moment the bottom touches the floor.',
            status: NoteStatus.published,
            publishedAt: new Date('2026-01-12T09:00:00Z')
        }),
        _id: new Types.ObjectId(SEED_NOTE_IDS.editorPublished)
    },
    {
        ...makeNote({
            userId: SEED_EDITOR_ID,
            title: 'Notes on a first vet visit',
            body: 'Bring the vaccination card, a stool sample, and a list of questions.'
        }),
        _id: new Types.ObjectId(SEED_NOTE_IDS.editorDraft)
    },
    {
        ...makeNote({
            userId: SEED_EDITOR_ID,
            title: 'A winter coat checklist',
            body: 'Measure the chest before ordering. Reflective strips matter more than the colour.',
            status: NoteStatus.archived,
            publishedAt: new Date('2025-11-03T09:00:00Z')
        }),
        _id: new Types.ObjectId(SEED_NOTE_IDS.editorArchived)
    },
    {
        ...makeNote({
            userId: SEED_ADMIN_ID,
            title: 'Welcome to the notes module',
            body: 'This note exists to be copied. Read how it is built, then delete it and write your own.',
            status: NoteStatus.published,
            publishedAt: new Date('2026-01-02T09:00:00Z')
        }),
        _id: new Types.ObjectId(SEED_NOTE_IDS.adminPublished)
    }
];

/**
 * One creation date for every note. The seed inserts in parallel, so stamped by the clock the rows
 * differ by milliseconds and the list (newest first, then `_id`) would come back in a different order each run.
 */
const SEED_CREATED_AT = new Date('2026-12-13T09:00:00Z');

/** Seed this collection. Collected into `moduleFixtures` (`./module-fixtures`); run by the furnished seed (also behind `shop`). */
const seedNoteCollection = (): Promise<SeedOutcome[]> =>
    Promise.all(
        noteFixtures.map((fixture) =>
            insertIfAbsent(noteRepository, { ...fixture, createdAt: SEED_CREATED_AT })
        )
    );

/**
 * This module's entry in the `shop` fixture table. Picked up by `npm run regenerate`
 * (`scenarios/module-fixtures.generated.ts`), so deleting this file deletes the entry.
 */
export const moduleFixture = { seed: seedNoteCollection };
