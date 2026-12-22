/**
 * @module
 * The note module's optional capabilities, each proved on its own: the cover image, the data
 * export and erasure, and the two writes the `locales` port makes on this collection.
 */

import { Types } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { observePort } from '@tests/ports';
import { asReject, asSuccess } from '@tests/response';
import { callerContextAs } from '@tests/callers';
import { MISSING_ID } from '@tests/ids';
import { asStub } from '@tests/stub';
import { withTransaction } from '@infrastructure/runtime/database';
import { registerTranslationPort, type TranslationPort } from '@kernel/translation';
import { getFallbackLocale, resetServedLanguages, setServedLanguages } from '@infrastructure/i18n';
import { logger } from '@infrastructure/adapters/logger';
import { NoteStatus } from '@types';
import * as auditPort from '@infrastructure/observability/audit';
import { notesAuditActions } from '../../audit';
import { noteRepository } from '../../repository';
import { collectPersonalData, eraseForUser } from '../../services/personal-data';
import { noteService } from '../../services';
import { createNote, fieldOf } from '../factories';

/* Only the filesystem-touching `remove` is stubbed; `applyImageWriteback` is a pure mutation. */
jest.mock('@infrastructure/adapters/image-store', () => ({
    ...jest.requireActual('@infrastructure/adapters/image-store'),
    imageStore: { remove: jest.fn().mockResolvedValue(true) }
}));

/** The mocked image store, so a case can assert what was removed. */
const { imageStore } = jest.requireMock<{ imageStore: { remove: jest.Mock } }>(
    '@infrastructure/adapters/image-store'
);

jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

setupTestDb();

afterEach(() => {
    registerTranslationPort(undefined);
    resetServedLanguages();
    // Spies are put back here, so a failing assertion cannot leave one behind for the next case.
    jest.restoreAllMocks();
    jest.clearAllMocks();
});

/** A person who owns notes: only an id, since the module reads nobody else's data. */
const someone = () => ({ id: new Types.ObjectId().toHexString(), email: 'someone@example.com' });

/** The three image fields an upload leaves on the request, for a cover called `name`. */
const image = (name: string) => ({
    imageUrl: `/images/${name}.jpg`,
    thumbnailUrl: `/images/${name}-t.webp`,
    pendingImageKey: undefined
});

describe('setCover', () => {
    it('stores the url and thumbnail, and audits the change', async () => {
        const owner = someone();
        const mine = await createNote({ userId: owner.id });
        const auditSpy = observePort(auditPort.emitAuditEvent);

        const saved = asSuccess(
            await noteService.setCover(
                String(mine._id),
                {
                    imageUrl: '/images/a.jpg',
                    thumbnailUrl: '/images/a-t.webp',
                    pendingImageKey: undefined
                },
                callerContextAs('editor', owner.id)
            )
        );

        expect(saved.data).toMatchObject({
            imageUrl: '/images/a.jpg',
            thumbnailUrl: '/images/a-t.webp'
        });
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({ action: notesAuditActions.NOTE_COVER_CHANGED })
        );
    });

    it('deletes the cover it replaced, once the new one is saved', async () => {
        const owner = someone();
        const mine = await createNote({ userId: owner.id });
        const context = callerContextAs('editor', owner.id);
        await noteService.setCover(String(mine._id), image('old'), context);
        await noteService.setCover(String(mine._id), image('new'), context);

        expect(imageStore.remove).toHaveBeenCalledWith('/images/old.jpg');
        expect(imageStore.remove).not.toHaveBeenCalledWith('/images/new.jpg');
    });

    it('saves the cover and logs when the image hand-off fails after the commit', async () => {
        const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        const owner = someone();
        const mine = await createNote({ userId: owner.id });

        // A pending key with nothing quarantined under it: the hand-off cannot read the upload.
        const saved = asSuccess(
            await noteService.setCover(
                String(mine._id),
                { ...image('slow'), pendingImageKey: 'missing' },
                callerContextAs('editor', owner.id)
            )
        );

        expect(saved.data).toMatchObject({ imageUrl: '/images/slow.jpg' });
        expect(logged).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Post-commit step failed: image enqueue.' })
        );
    });

    it('answers 404 for someone else’s note, and changes nothing', async () => {
        const owner = someone();
        const stranger = someone();
        const theirs = await createNote({ userId: owner.id });

        const refused = asReject(
            await noteService.setCover(
                String(theirs._id),
                { imageUrl: '/images/x.jpg', thumbnailUrl: undefined, pendingImageKey: undefined },
                callerContextAs('editor', stranger.id)
            )
        );

        expect(refused.status).toBe(404);
        expect(await fieldOf(String(theirs._id), 'imageUrl')).toBeUndefined();
    });
});

describe('personal data', () => {
    it('exports every note the subject owns, drafts included, and nobody else’s', async () => {
        const subject = someone();
        const other = someone();
        await createNote({ userId: subject.id, title: 'Draft' });
        await createNote({ userId: subject.id, title: 'Out', status: NoteStatus.published });
        await createNote({ userId: other.id, title: 'Not yours' });

        const exported = await collectPersonalData({
            userId: subject.id,
            email: subject.email,
            emailVerified: true,
            active: true
        });

        expect(exported.map((note) => note.title).toSorted()).toEqual(['Draft', 'Out']);
    });

    it('carries a note’s titles in the other served languages, one language per read, and only where one is stored', async () => {
        const subject = someone();
        const other = someone();
        const translated = await createNote({ userId: subject.id, title: 'Blue mug' });
        const plain = await createNote({ userId: subject.id, title: 'Black cat' });
        await createNote({ userId: other.id, title: 'Not yours' });
        const resolve = jest.fn((_type: string, _ids: string[], chain: string[]) =>
            Promise.resolve(
                new Map(
                    chain[0] === 'it'
                        ? [[String(translated._id), { title: 'Tazza blu' }]]
                        : chain[0] === 'de'
                          ? [[String(translated._id), { body: 'Text without a title' }]]
                          : []
                )
            )
        );
        registerTranslationPort(asStub<TranslationPort>({ resolve }));
        setServedLanguages(['it', 'de'], []);

        const exported = await collectPersonalData({
            userId: subject.id,
            email: subject.email,
            emailVerified: true,
            active: true
        });

        const byTitle = (title: string) => exported.find((note) => note.title === title);
        expect(byTitle('Blue mug')?.translations).toEqual({ it: { title: 'Tazza blu' } });
        expect(byTitle('Black cat')).not.toHaveProperty('translations');
        const asked = resolve.mock.calls.map((call) => call[2]);
        expect(asked.every((chain) => chain.length === 1)).toBe(true);
        expect(resolve.mock.calls.every(([type, ids]) => type === 'note' && ids.length === 2)).toBe(
            true
        );
        expect(asked.flat()).toEqual(expect.arrayContaining(['it', 'de']));
        expect(asked.flat()).not.toContain(getFallbackLocale());
        const idsAsked = resolve.mock.calls.flatMap(([, ids]) => ids);
        expect(new Set(idsAsked)).toEqual(new Set([String(translated._id), String(plain._id)]));
    });

    it('carries no translations key when nothing is registered to read them', async () => {
        const subject = someone();
        await createNote({ userId: subject.id, title: 'Blue mug' });
        setServedLanguages(['it'], []);

        const exported = await collectPersonalData({
            userId: subject.id,
            email: subject.email,
            emailVerified: true,
            active: true
        });

        expect(exported).toHaveLength(1);
        expect(exported[0]).not.toHaveProperty('translations');
    });

    it('reads the titles of every page of a long list, not only the first', async () => {
        const subject = someone();
        await Promise.all(
            Array.from({ length: 101 }, (_, index) =>
                createNote({ userId: subject.id, title: `Note ${String(index)}` })
            )
        );
        const resolve = jest.fn((_type: string, ids: string[], chain: string[]) =>
            Promise.resolve(
                new Map(chain[0] === 'it' ? ids.map((id) => [id, { title: `Titolo ${id}` }]) : [])
            )
        );
        registerTranslationPort(asStub<TranslationPort>({ resolve }));
        setServedLanguages(['it'], []);

        const exported = await collectPersonalData({
            userId: subject.id,
            email: subject.email,
            emailVerified: true,
            active: true
        });

        expect(exported).toHaveLength(101);
        expect(exported.every((note) => note.translations?.it?.title === `Titolo ${note.id}`)).toBe(
            true
        );
        // One page of 100, then one of 1: two reads for the one language.
        expect(resolve.mock.calls.filter((call) => call[2][0] === 'it')).toHaveLength(2);
    });

    it('exports an empty list, not nothing, for a subject with no notes', async () => {
        const subject = someone();

        expect(
            await collectPersonalData({
                userId: subject.id,
                email: subject.email,
                emailVerified: true,
                active: true
            })
        ).toEqual([]);
    });

    it('erases only the subject’s rows, and defers deleting the cover files until after commit', async () => {
        const subject = someone();
        const other = someone();
        const withCover = await createNote({ userId: subject.id });
        withCover.imageUrl = '/images/cover.jpg';
        await noteRepository.save(withCover);
        const withoutCover = await createNote({ userId: subject.id });
        const kept = await createNote({ userId: other.id });
        const removeAll = jest.fn().mockResolvedValue(0);
        registerTranslationPort(asStub<TranslationPort>({ removeAll }));

        const afterErase = await withTransaction((session) => eraseForUser(subject.id, session));

        expect(await noteRepository.count({ userId: new Types.ObjectId(subject.id) })).toBe(0);
        expect(await noteRepository.findById(String(kept._id))).not.toBeNull();
        // Both of the subject's notes, the one with no cover too, and the erasure's session; never `other`'s.
        expect(removeAll).toHaveBeenCalledTimes(1);
        expect(removeAll).toHaveBeenCalledWith(
            'note',
            expect.arrayContaining([String(withCover._id), String(withoutCover._id)]),
            expect.anything()
        );
        expect(removeAll.mock.calls[0]?.[1]).toHaveLength(2);
        expect(removeAll.mock.calls[0]?.[1]).not.toContain(String(kept._id));
        // The rows are gone with the transaction; the files are not touched until the step runs.
        expect(imageStore.remove).not.toHaveBeenCalled();
        await afterErase();
        expect(imageStore.remove).toHaveBeenCalledTimes(1);
        expect(imageStore.remove).toHaveBeenCalledWith('/images/cover.jpg');
    });
});

describe('the writes `locales` makes on this collection', () => {
    it("reads a note's edit counter, whoever owns it, and nothing for a missing one", async () => {
        const owner = someone();
        const mine = await createNote({ userId: owner.id });

        expect(await noteRepository.translatable.revisionOf(String(mine._id))).toBe(0);
        expect(await noteRepository.translatable.revisionOf(MISSING_ID)).toBeUndefined();
    });

    it("reads a note's own text for the named columns, and nothing for a missing one", async () => {
        const owner = someone();
        const mine = await createNote({ userId: owner.id, title: 'Before' });

        expect(await noteRepository.translatable.sourceOf(String(mine._id), ['title'])).toEqual({
            title: 'Before'
        });
        expect(await noteRepository.translatable.sourceOf(MISSING_ID, ['title'])).toBeUndefined();
    });

    it('moves updatedAt, the ETag, when only a translation changed', async () => {
        const owner = someone();
        const mine = await createNote({ userId: owner.id });
        const before = await fieldOf(String(mine._id), 'updatedAt');
        await new Promise((resolve) => setTimeout(resolve, 5));

        expect(await noteRepository.translatable.markEdited(String(mine._id))).toBe(true);

        const after = await fieldOf(String(mine._id), 'updatedAt');
        expect(after?.getTime()).toBeGreaterThan(before?.getTime() ?? Infinity);
    });

    it('says the owner is gone when a note has no row to stamp', async () => {
        expect(await noteRepository.translatable.markEdited(MISSING_ID)).toBe(false);
    });
});

describe('the image digest writeback', () => {
    it('writes the digested urls only when the pending key still matches, and clears it', async () => {
        const owner = someone();
        const mine = await createNote({ userId: owner.id });
        mine.pendingImageKey = 'key-1';
        await noteRepository.save(mine);
        const urls = { imageUrl: '/images/done.jpg', thumbnailUrl: '/images/done-t.webp' };

        const wrote = await noteRepository.writebackImage(String(mine._id), 'key-1', urls);

        expect(wrote).toBe(true);
        expect(await fieldOf(String(mine._id), 'pendingImageKey')).toBeUndefined();
    });

    it('ignores a stale job whose key was superseded', async () => {
        const owner = someone();
        const mine = await createNote({ userId: owner.id });
        mine.pendingImageKey = 'key-2';
        await noteRepository.save(mine);

        const wrote = await noteRepository.writebackImage(String(mine._id), 'key-1', {
            imageUrl: '/images/stale.jpg',
            thumbnailUrl: '/images/stale-t.webp'
        });

        expect(wrote).toBe(false);
        expect(await fieldOf(String(mine._id), 'imageUrl')).toBeUndefined();
    });

    it('counts a repeat of an already-applied job as held, so the live files are kept', async () => {
        const owner = someone();
        const mine = await createNote({ userId: owner.id });
        mine.pendingImageKey = 'key-1';
        await noteRepository.save(mine);
        const urls = { imageUrl: '/images/done.jpg', thumbnailUrl: '/images/done-t.webp' };
        await noteRepository.writebackImage(String(mine._id), 'key-1', urls);

        expect(await noteRepository.writebackImage(String(mine._id), 'key-1', urls)).toBe(true);
    });
});
