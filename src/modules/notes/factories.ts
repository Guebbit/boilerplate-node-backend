/**
 * @module
 * In any module: how a row is built for a test or a seed. Reachable at `@modules/<name>/factories`
 * and never from the barrel — it writes past the rules a service enforces.
 * Here: one draft note, with every field defaulted.
 *
 * @see docs/understand/modules.md#what-a-module-contains
 */

import { Types } from 'mongoose';
import { NoteStatus } from '@types';
import type { NoteDocument } from './model';

/** What a caller may vary when building a note; everything else takes a default. */
export interface NoteOverrides {
    /** 24-char hex of the owning user. */
    userId: string;
    /** Defaults to a fixed title. */
    title?: string;
    /** Defaults to a fixed body. */
    body?: string;
    /** Defaults to `draft`. */
    status?: NoteStatus;
    /** Pins the `_id`, for a seed that must find the same row again. */
    id?: string;
    /** Stamped as published; leave out for a draft. */
    publishedAt?: Date;
}

/** A note fixture with its `_id` pinned — what a seed needs to find the same row again. */
export type PinnedNote = Partial<NoteDocument> & { _id: Types.ObjectId };

/**
 * Build a note ready for `noteRepository.create`.
 * @param overrides - the owner, plus anything else the case cares about
 */
export const makeNote = (overrides: NoteOverrides): Partial<NoteDocument> => ({
    ...(overrides.id === undefined ? {} : { _id: new Types.ObjectId(overrides.id) }),
    userId: new Types.ObjectId(overrides.userId),
    title: overrides.title ?? 'A note',
    body: overrides.body ?? 'What this note says.',
    status: overrides.status ?? NoteStatus.draft,
    ...(overrides.publishedAt === undefined ? {} : { publishedAt: overrides.publishedAt })
});
