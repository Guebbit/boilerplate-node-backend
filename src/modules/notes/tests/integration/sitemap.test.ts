/**
 * @module
 * What the notes module lists in the sitemap: the published notes and nothing else, each at its
 * public page. The sitemap's own files are `sitemap`'s tests; this is only the source.
 */

import { Types } from 'mongoose';
import { NoteStatus } from '@types';
import { setupTestDb } from '@tests/setup-test-db';
import { notesSitemapSource } from '../../sitemap';
import { createNote, readNote } from '../factories';

setupTestDb();

/** A note owner who does not matter to the case. */
const owner = (): string => new Types.ObjectId().toHexString();

describe('the notes sitemap source', () => {
    it('lists a published note at its public page, dated by its last change', async () => {
        const note = await createNote({
            userId: owner(),
            status: NoteStatus.published,
            publishedAt: new Date()
        });
        const id = String(note._id);

        const [entry] = await notesSitemapSource.page(1, 10);

        expect(entry.path).toBe(`notes/published/${id}`);
        const stored = await readNote(id);
        expect(entry.lastmod).toEqual(stored?.updatedAt);
        expect(await notesSitemapSource.count()).toBe(1);
    });

    it('leaves out a draft and an archived note', async () => {
        await createNote({ userId: owner() });
        await createNote({ userId: owner(), status: NoteStatus.archived });

        expect(await notesSitemapSource.count()).toBe(0);
        expect(await notesSitemapSource.page(1, 10)).toEqual([]);
    });

    it('cuts the published notes into runs of the size asked, in a stable order', async () => {
        const ids: string[] = [];
        for (let created = 0; created < 3; created += 1) {
            const note = await createNote({
                userId: owner(),
                status: NoteStatus.published,
                publishedAt: new Date()
            });
            ids.push(String(note._id));
        }

        const first = await notesSitemapSource.page(1, 2);
        const second = await notesSitemapSource.page(2, 2);

        expect(await notesSitemapSource.count()).toBe(3);
        expect([...first, ...second].map(({ path }) => path)).toEqual(
            ids.toSorted().map((id) => `notes/published/${id}`)
        );
        expect(first).toHaveLength(2);
        expect(second).toHaveLength(1);
    });
});
