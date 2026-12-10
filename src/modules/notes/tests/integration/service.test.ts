/**
 * @module
 * The note service against a real database: ownership rides in the query (own, any, or
 * nothing), the status lifecycle is enforced on write, `publishedAt` stamps once, a publish is
 * announced exactly once, and the body ceiling comes from the environment.
 */

import { Types } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { withEnvironmentOverrides } from '@tests/environment';
import { observePort } from '@tests/ports';
import { asReject, asSuccess } from '@tests/response';
import { callerContextAs, testCallerContext } from '@tests/callers';
import { MISSING_ID } from '@tests/ids';
import { asStub } from '@tests/stub';
import { markDomainEventsWired, onDomainEvent, resetDomainEvents } from '@kernel/events';
import { registerTranslationPort, type TranslationPort } from '@kernel/translation';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import { NoteStatus } from '@types';
import * as auditPort from '@infrastructure/observability/audit';
import * as analyticsPort from '@infrastructure/observability/analytics';
import { notesAuditActions } from '../../audit';
import { NOTE_PUBLISHED } from '../../events';
import { noteRepository } from '../../repository';
import { noteService } from '../../services';
import { createNote, fieldOf } from '../factories';

/**
 * The audit and analytics ports are REPLACED, not spied on: `jest.spyOn` cannot redefine the
 * non-configurable getter a CommonJS namespace import exposes. See `tests/support/ports.ts`.
 */
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);
/* Only the filesystem-touching `remove` is stubbed; `applyImageWriteback` is a pure mutation. */
jest.mock('@infrastructure/adapters/image-store', () => ({
    ...jest.requireActual('@infrastructure/adapters/image-store'),
    imageStore: { remove: jest.fn().mockResolvedValue(true) }
}));

/** The mocked image store, so a case can assert what was removed. */
const { imageStore } = jest.requireMock<{ imageStore: { remove: jest.Mock } }>(
    '@infrastructure/adapters/image-store'
);

jest.mock('@infrastructure/observability/analytics', () => ({
    __esModule: true,
    ...jest.requireActual('@infrastructure/observability/analytics'),
    emitAnalyticsEvent: jest.fn()
}));

setupTestDb();

afterEach(() => {
    resetDomainEvents();
    registerTranslationPort(undefined);
    jest.clearAllMocks();
});

/** A person who owns notes: only an id, since the module reads nobody else's data. */
const aPerson = () => ({ id: new Types.ObjectId().toHexString() });

/** A signed-in customer. */
const aCustomer = () => {
    const user = aPerson();
    return { user, context: callerContextAs('editor', user.id) };
};

/** An administrator, who holds every `notes.*` key. */
const anAdmin = () => {
    const user = aPerson();
    return { user, context: callerContextAs('admin', user.id) };
};

describe('create', () => {
    it('writes a trimmed draft owned by the caller', async () => {
        const { user, context } = aCustomer();

        const created = asSuccess(
            await noteService.create({ title: '  A title ', body: ' A body ' }, context)
        );

        expect(created.status).toBe(201);
        expect(created.data).toMatchObject({
            title: 'A title',
            body: 'A body',
            status: NoteStatus.draft,
            userId: user.id
        });
        expect(created.data.publishedAt).toBeUndefined();
    });

    it('answers 401 for a caller with no identity', async () => {
        const refused = asReject(
            await noteService.create({ title: 'T', body: 'B' }, testCallerContext)
        );

        expect(refused.status).toBe(401);
        expect(await noteRepository.count()).toBe(0);
    });

    it('refuses a body over the deployment’s ceiling, and writes nothing', async () => {
        const { context } = aCustomer();

        await withEnvironmentOverrides({ NODE_NOTE_BODY_MAX_LENGTH: '5' }, async () => {
            const refused = asReject(
                await noteService.create({ title: 'T', body: '123456' }, context)
            );

            expect(refused.status).toBe(422);
        });
        expect(await noteRepository.count()).toBe(0);
    });

    it('accepts a body exactly at the ceiling', async () => {
        const { context } = aCustomer();

        await withEnvironmentOverrides({ NODE_NOTE_BODY_MAX_LENGTH: '5' }, async () => {
            asSuccess(await noteService.create({ title: 'T', body: '12345' }, context));
        });
    });

    it('audits the creation against the new note', async () => {
        const { context } = aCustomer();
        const auditSpy = observePort(auditPort.emitAuditEvent);

        const created = asSuccess(await noteService.create({ title: 'T', body: 'B' }, context));

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: notesAuditActions.NOTE_CREATED,
                targetId: created.data.id
            })
        );
    });
});

describe('who may read what', () => {
    it('lets an owner read their own draft', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });

        expect(await noteService.getById(String(mine._id), context)).toMatchObject({
            id: String(mine._id)
        });
    });

    it('answers null, never a refusal, for someone else’s note', async () => {
        const { user } = aCustomer();
        const { context: other } = aCustomer();
        const mine = await createNote({ userId: user.id });

        expect(await noteService.getById(String(mine._id), other)).toBeNull();
    });

    it('lets a caller holding display:Note read anyone’s', async () => {
        const { user } = aCustomer();
        const { context: admin } = anAdmin();
        const theirs = await createNote({ userId: user.id, title: 'Theirs' });

        expect(await noteService.getById(String(theirs._id), admin)).toMatchObject({
            title: 'Theirs'
        });
    });

    it('answers null for an id nothing holds', async () => {
        const { context } = aCustomer();

        expect(await noteService.getById(MISSING_ID, context)).toBeNull();
    });
});

describe('getById on a published note', () => {
    it('reads it for anyone, a stranger and an anonymous caller included', async () => {
        const { user } = aCustomer();
        const { context: stranger } = aCustomer();
        const published = await createNote({ userId: user.id, status: NoteStatus.published });

        expect(await noteService.getById(String(published._id), stranger)).toMatchObject({
            status: NoteStatus.published
        });
        expect(await noteService.getById(String(published._id), testCallerContext)).toMatchObject({
            status: NoteStatus.published
        });
    });

    it.each([NoteStatus.draft, NoteStatus.archived])(
        'answers null for a stranger asking about a %s one, the same as a missing id',
        async (status) => {
            const { user } = aCustomer();
            const hidden = await createNote({ userId: user.id, status });

            expect(await noteService.getById(String(hidden._id), testCallerContext)).toBeNull();
            expect(await noteService.getById(MISSING_ID, testCallerContext)).toBeNull();
        }
    );
});

describe('search', () => {
    it('lists only the caller’s own notes', async () => {
        const { user, context } = aCustomer();
        const { user: other } = aCustomer();
        await createNote({ userId: user.id, title: 'Mine' });
        await createNote({ userId: other.id, title: 'Theirs' });

        const { items, meta } = await noteService.search({}, context);

        expect(items.map((item) => item.title)).toEqual(['Mine']);
        expect(meta.totalItems).toBe(1);
    });

    it('lists everyone’s for a caller holding display:Note', async () => {
        const { user } = aCustomer();
        const { user: other } = aCustomer();
        const { context: admin } = anAdmin();
        await createNote({ userId: user.id, title: 'One' });
        await createNote({ userId: other.id, title: 'Two' });

        const { items } = await noteService.search({ sort: ['title'] }, admin);

        expect(items.map((item) => [item.title, item.userId])).toEqual([
            ['One', user.id],
            ['Two', other.id]
        ]);
    });

    it('narrows by status', async () => {
        const { user, context } = aCustomer();
        await createNote({ userId: user.id, title: 'Draft one' });
        await createNote({ userId: user.id, title: 'Out', status: NoteStatus.published });

        const { items } = await noteService.search({ status: NoteStatus.published }, context);

        expect(items.map((item) => item.title)).toEqual(['Out']);
    });

    it('finds by text in the title or the body', async () => {
        const { user, context } = aCustomer();
        await createNote({ userId: user.id, title: 'Puppies', body: 'x' });
        await createNote({ userId: user.id, title: 'Kittens', body: 'about puppies too' });
        await createNote({ userId: user.id, title: 'Birds', body: 'y' });

        const { items } = await noteService.search({ text: 'puppies', sort: ['title'] }, context);

        expect(items.map((item) => item.title)).toEqual(['Kittens', 'Puppies']);
    });

    it('never lets a translated match open a note the caller may not read', async () => {
        const { user, context } = aCustomer();
        const { user: other } = aCustomer();
        const theirDraft = await createNote({ userId: other.id, title: 'Sketch' });
        const mine = await createNote({ userId: user.id, title: 'Mine' });
        // A stand-in port: both ids match "by translation", neither matches by title or body.
        registerTranslationPort(
            asStub<TranslationPort>({
                search: jest.fn().mockResolvedValue([String(theirDraft._id), String(mine._id)]),
                resolve: jest.fn().mockResolvedValue(new Map())
            })
        );

        const { items } = await noteService.search({ text: 'zzz' }, context);

        expect(items.map((item) => item.title)).toEqual(['Mine']);
    });

    it('lists nothing for a caller who holds no notes key at all', async () => {
        const { user } = aCustomer();
        await createNote({ userId: user.id });

        const { items } = await noteService.search({}, testCallerContext);

        expect(items).toEqual([]);
    });
});

describe('updateById', () => {
    it('audits which text fields moved, by name only', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id, title: 'Old', body: 'Same' });

        await noteService.updateById(String(mine._id), { title: ' New ', body: 'Same' }, context);

        const row = auditSpy.mock.calls
            .map(([entry]) => entry)
            .find((entry) => entry.action === notesAuditActions.NOTE_UPDATED);
        expect(row?.metadata).toEqual({ changedFields: ['title'] });
    });

    it('edits the caller’s own note and trims what it writes', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });

        const saved = asSuccess(
            await noteService.updateById(
                String(mine._id),
                { title: ' New ', body: ' Words ' },
                context
            )
        );

        expect(saved.data).toMatchObject({
            title: 'New',
            body: 'Words',
            status: NoteStatus.draft
        });
    });

    it('answers 404 for someone else’s note, and leaves it untouched', async () => {
        const { user } = aCustomer();
        const { context: other } = aCustomer();
        const theirs = await createNote({ userId: user.id, title: 'Theirs' });

        const refused = asReject(
            await noteService.updateById(String(theirs._id), { title: 'Mine now' }, other)
        );

        expect(refused.status).toBe(404);
        expect(await fieldOf(String(theirs._id), 'title')).toBe('Theirs');
    });

    it('lets admin:Note edit anyone’s', async () => {
        const { user } = aCustomer();
        const { context: admin } = anAdmin();
        const theirs = await createNote({ userId: user.id });

        asSuccess(
            await noteService.updateById(String(theirs._id), { title: 'Edited by staff' }, admin)
        );

        expect(await fieldOf(String(theirs._id), 'title')).toBe('Edited by staff');
    });

    it('answers 404 for an id nothing holds', async () => {
        const { context } = aCustomer();

        expect(
            asReject(await noteService.updateById(MISSING_ID, { title: 'x' }, context)).status
        ).toBe(404);
    });

    it('refuses a body over the ceiling', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });

        await withEnvironmentOverrides({ NODE_NOTE_BODY_MAX_LENGTH: '3' }, async () => {
            expect(
                asReject(await noteService.updateById(String(mine._id), { body: 'abcd' }, context))
                    .status
            ).toBe(422);
        });
    });

    it('edits the fields and leaves the status alone, announcing nothing', async () => {
        const { user, context } = aCustomer();
        const seen = collectPublished();
        const mine = await createNote({ userId: user.id });

        asSuccess(await noteService.updateById(String(mine._id), { title: 'Reworded' }, context));
        await settleOutboxNudges();

        expect(await fieldOf(String(mine._id), 'status')).toBe(NoteStatus.draft);
        expect(seen).toEqual([]);
    });

    it('audits the edit', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });
        const auditSpy = observePort(auditPort.emitAuditEvent);

        await noteService.updateById(String(mine._id), { title: 'Reworded' }, context);

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({ action: notesAuditActions.NOTE_UPDATED })
        );
    });
});

/** Collects every `note.published` event the bus carries. */
const collectPublished = () => {
    // The relay only dispatches in a process where modules have subscribed.
    markDomainEventsWired();
    const seen: unknown[] = [];
    onDomainEvent(NOTE_PUBLISHED, (payload) => {
        seen.push(payload);
    });
    return seen;
};

/** What a caller who may do nothing to a note is told. */
const NO_ACTIONS = {
    publish: false,
    archive: false,
    unarchive: false,
    update: false,
    delete: false
};

describe('publishing, through the publish door', () => {
    it('stamps publishedAt and announces the publish once, with the owner and the title', async () => {
        const { user, context } = aCustomer();
        const seen = collectPublished();
        const mine = await createNote({ userId: user.id, title: 'Out soon' });

        const saved = asSuccess(await noteService.publishById(String(mine._id), context));
        await settleOutboxNudges();

        expect(saved.data.publishedAt).toBeDefined();
        expect(seen).toEqual([{ noteId: String(mine._id), userId: user.id, title: 'Out soon' }]);
    });

    it('writes exactly one outbox row for one publish, keyed by the note', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });

        await noteService.publishById(String(mine._id), context);
        await settleOutboxNudges();

        const rows = await outboxEventModel.find({ name: NOTE_PUBLISHED }).lean().exec();
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ aggregateId: String(mine._id) });
    });

    it('announces once, and refuses the loser, when two requests publish the same draft', async () => {
        const { user, context } = aCustomer();
        const seen = collectPublished();
        const mine = await createNote({ userId: user.id, title: 'Race' });
        const publish = () => noteService.publishById(String(mine._id), context);

        const settled = await Promise.all([publish(), publish()]);
        await settleOutboxNudges();

        // Exactly one racer lands; the other is told the move is no longer open.
        expect(settled.map(({ status }) => status).toSorted()).toEqual([200, 409]);
        expect(await outboxEventModel.countDocuments({ name: NOTE_PUBLISHED })).toBe(1);
        expect(seen).toHaveLength(1);
    });

    it('records the publish as an analytics event', async () => {
        const { user, context } = aCustomer();
        const analyticsSpy = observePort(analyticsPort.emitAnalyticsEvent);
        const mine = await createNote({ userId: user.id });

        await noteService.publishById(String(mine._id), context);

        expect(analyticsSpy).toHaveBeenCalledWith(
            expect.objectContaining({ event: 'note_published' })
        );
    });

    it('announces nothing when a published note is saved again', async () => {
        const { user, context } = aCustomer();
        const seen = collectPublished();
        const published = await createNote({
            userId: user.id,
            status: NoteStatus.published,
            publishedAt: new Date('2026-01-01T00:00:00Z')
        });

        await noteService.updateById(String(published._id), { title: 'Reworded' }, context);
        await settleOutboxNudges();

        expect(seen).toEqual([]);
    });

    it('announces again after an archive and a restore, but keeps the original publishedAt', async () => {
        const { user, context } = aCustomer();
        const seen = collectPublished();
        const mine = await createNote({ userId: user.id });
        const id = String(mine._id);

        const first = asSuccess(await noteService.publishById(id, context));
        await noteService.archiveById(id, context);
        await noteService.unarchiveById(id, context);
        const again = asSuccess(await noteService.publishById(id, context));
        await settleOutboxNudges();

        expect(seen).toHaveLength(2);
        expect(again.data.publishedAt).toEqual(first.data.publishedAt);
    });
});

describe('the lifecycle doors', () => {
    it('refuses an event the lifecycle does not have with 409, a per-verb code and no write', async () => {
        const { user, context } = aCustomer();
        const archived = await createNote({ userId: user.id, status: NoteStatus.archived });

        const refused = asReject(await noteService.publishById(String(archived._id), context));

        expect(refused.status).toBe(409);
        expect(refused.errors[0]).toMatchObject({
            code: 'NOTE_NOT_PUBLISHABLE',
            details: { status: NoteStatus.archived }
        });
        expect(await fieldOf(String(archived._id), 'status')).toBe(NoteStatus.archived);
    });

    it.each([
        ['archiveById', NoteStatus.archived, 'NOTE_NOT_ARCHIVABLE'],
        ['unarchiveById', NoteStatus.draft, 'NOTE_NOT_UNARCHIVABLE'],
        ['publishById', NoteStatus.published, 'NOTE_NOT_PUBLISHABLE']
    ] as const)(
        'refuses %s from %s, where it already is: that is not a move',
        async (door, status, code) => {
            const { user, context } = aCustomer();
            const mine = await createNote({ userId: user.id, status });

            const refused = asReject(await noteService[door](String(mine._id), context));

            expect(refused.status).toBe(409);
            expect(refused.errors[0]).toMatchObject({ code, details: { status } });
        }
    );

    it('answers 404, not 409, for someone else’s note, so an id reveals nothing', async () => {
        const { context } = aCustomer();
        const stranger = aPerson();
        const theirs = await createNote({ userId: stranger.id });

        expect(asReject(await noteService.publishById(String(theirs._id), context)).status).toBe(
            404
        );
        expect(asReject(await noteService.publishById(MISSING_ID, context)).status).toBe(404);
    });

    it('lets an administrator move anyone’s note', async () => {
        const { context: admin } = anAdmin();
        const owner = aPerson();
        const theirs = await createNote({ userId: owner.id });

        const moved = asSuccess(await noteService.archiveById(String(theirs._id), admin));

        expect(moved.data.status).toBe(NoteStatus.archived);
    });

    it('audits the move with where it came from and went to', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });
        const auditSpy = observePort(auditPort.emitAuditEvent);

        await noteService.archiveById(String(mine._id), context);

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: notesAuditActions.NOTE_STATUS_CHANGED,
                metadata: {
                    event: 'archive',
                    from: NoteStatus.draft,
                    to: NoteStatus.archived
                }
            })
        );
    });

    it('answers with the actions this caller has on the moved note', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });

        const moved = asSuccess(await noteService.publishById(String(mine._id), context));

        expect(moved.data.actions).toEqual({
            publish: false,
            archive: true,
            unarchive: false,
            update: true,
            delete: true
        });
    });
});

describe('actions on rows', () => {
    it('gives a display-only caller no moves and no edits on someone else’s note', async () => {
        const moderator = aPerson();
        const owner = aPerson();
        const theirs = await createNote({ userId: owner.id });

        const read = await noteService.getById(
            String(theirs._id),
            callerContextAs('moderator', moderator.id)
        );

        expect(read?.actions).toEqual(NO_ACTIONS);
    });

    it("gives the author the moves from the current status, and a stranger's read all false", async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({
            userId: user.id,
            status: NoteStatus.published,
            publishedAt: new Date('2026-01-01T00:00:00Z')
        });

        const own = await noteService.getById(String(mine._id), context);
        const { context: stranger } = aCustomer();
        const strangerRead = await noteService.getById(String(mine._id), stranger);

        expect(own?.actions).toEqual({
            publish: false,
            archive: true,
            unarchive: false,
            update: true,
            delete: true
        });
        expect(strangerRead?.actions).toEqual(NO_ACTIONS);
    });

    it('puts the actions on every row of a search', async () => {
        const { user, context } = aCustomer();
        await createNote({ userId: user.id, title: 'Draft row' });
        await createNote({
            userId: user.id,
            title: 'Published row',
            status: NoteStatus.published,
            publishedAt: new Date('2026-01-01T00:00:00Z')
        });

        const page = await noteService.search({}, context);

        const actionsOf = (title: string) =>
            page.items.find((item) => item.title === title)?.actions;
        expect(page.items).toHaveLength(2);
        expect(actionsOf('Draft row')).toEqual({
            publish: true,
            archive: true,
            unarchive: false,
            update: true,
            delete: true
        });
        expect(actionsOf('Published row')).toEqual({
            publish: false,
            archive: true,
            unarchive: false,
            update: true,
            delete: true
        });
    });
});

describe('removeById', () => {
    it('deletes the caller’s own note', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });

        asSuccess(await noteService.removeById(String(mine._id), context));

        expect(await noteRepository.findById(String(mine._id))).toBeNull();
    });

    it('deletes the note and its cover when no translation port is registered', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });
        mine.imageUrl = '/images/cover.jpg';
        await noteRepository.save(mine);

        asSuccess(await noteService.removeById(String(mine._id), context));

        expect(await noteRepository.findById(String(mine._id))).toBeNull();
        expect(imageStore.remove).toHaveBeenCalledWith('/images/cover.jpg');
    });

    it('keeps the note, its cover and its audit row when the translated titles cannot be removed', async () => {
        const { user, context } = aCustomer();
        const mine = await createNote({ userId: user.id });
        mine.imageUrl = '/images/cover.jpg';
        await noteRepository.save(mine);
        const removeAll = jest.fn().mockRejectedValue(new Error('down'));
        registerTranslationPort(asStub<TranslationPort>({ removeAll }));
        const auditSpy = observePort(auditPort.emitAuditEvent);

        await expect(noteService.removeById(String(mine._id), context)).rejects.toThrow('down');

        // The third argument is the delete's transaction: the note and its titles go together or not at all.
        expect(removeAll).toHaveBeenCalledWith('note', [String(mine._id)], expect.anything());
        expect(await noteRepository.findById(String(mine._id))).not.toBeNull();
        expect(imageStore.remove).not.toHaveBeenCalled();
        expect(auditSpy).not.toHaveBeenCalled();
    });

    it('answers 404 for someone else’s, and keeps it', async () => {
        const { user } = aCustomer();
        const { context: other } = aCustomer();
        const theirs = await createNote({ userId: user.id });

        expect(asReject(await noteService.removeById(String(theirs._id), other)).status).toBe(404);
        expect(await noteRepository.findById(String(theirs._id))).not.toBeNull();
    });

    it('lets admin:Note remove anyone’s, and audits it', async () => {
        const { user } = aCustomer();
        const { context: admin } = anAdmin();
        const theirs = await createNote({ userId: user.id });
        const auditSpy = observePort(auditPort.emitAuditEvent);

        asSuccess(await noteService.removeById(String(theirs._id), admin));

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: notesAuditActions.NOTE_DELETED,
                targetId: String(theirs._id)
            })
        );
    });
});
