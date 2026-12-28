/**
 * @module
 * Conditional writes (RFC 9110 §13.1.1) on versioned rows: `ETag` on a read, optional `If-Match`
 * on a write, 412 when the row moved since the caller read it. A note is always driven; a tier
 * with more versioned resources drives those beside it.
 *
 * On core the rule branches are driven through notes, users, the caller's own account, webhook
 * subscriptions and languages. The version is the row's `editRevision` counter (see
 * `src/infrastructure/persistence/versioning.ts`).
 */
import { Types, connection } from 'mongoose';
import { DAY_MS } from '@domain-primitives/time';
import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { createUser } from '@modules/users/tests/factories';
import { webhookSubscriptionModel } from '@modules/webhooks/model';
import { webhookSubscriptionRepository } from '@modules/webhooks/repository';
import { userModel } from '@modules/users/model';
import { noteModel } from '@modules/notes/model';
import { userRepository } from '@modules/users/repository';
import { setPassword } from '@modules/users/services/credentials';
import { accountUserService } from '@modules/users/friends/account';
import { withTransaction } from '@infrastructure/runtime/database';
import type { UserDocument } from '@modules/users/model';
import {
    PreconditionFailedError,
    runWithPrecondition,
    versionOf,
    etagOf as etagFor
} from '@infrastructure/persistence/versioning';
import { localeModel } from '@modules/locales/model';
import { localeRepository } from '@modules/locales/repository';
import { givenLocale } from '@modules/locales/tests/factories';

setupTestDb();

/** What one versioned resource needs to be driven the same way as the others. */
interface Resource {
    /** The resource's name in the test title. */
    name: string;
    /** The collection that holds the row, to read its stored counter. */
    collection: string;
    /** Seeds a row: the path that writes it, the path that reads it, the caller, and the row's id. */
    seed: () => Promise<{ path: string; readPath: string; bearer: string; id: string }>;
    /** Brings a seeded row to a state its hard delete accepts (a row whose lifecycle forbids it is moved on first). */
    readyToDelete?: (id: string) => Promise<unknown>;
    /** A body the resource accepts on PATCH; `n` makes two edits differ. */
    edit: (n: number) => Record<string, unknown>;
    /** What `stored` reads back once edit `n` has landed. */
    expected: (n: number) => unknown;
    /** Reads back the one field `edit` writes, by row id. */
    stored: (id: string) => Promise<unknown>;
    /** The query string its DELETE takes; a resource with one delete tier takes none. */
    deleteQuery?: string;
}

/** The versioned resources. Each edit touches one field no lifecycle rule guards. */
const RESOURCES: Resource[] = [
    {
        name: 'a note',
        collection: 'notes',
        seed: async () => {
            const { bearer } = await authenticateAs('admin');
            const created = await api()
                .post('/notes')
                .set('Authorization', bearer)
                .send({ title: 'First', body: 'Hello' })
                .expect(201);
            const id = String(created.body.id);
            return { path: `/notes/${id}`, readPath: `/notes/${id}`, bearer, id };
        },
        edit: (n) => ({ title: `edited-${n.toString()}` }),
        expected: (n) => `edited-${n.toString()}`,
        stored: (id) => noteModel.findById(id).then((row) => row?.title)
    },
    {
        name: 'a user',
        collection: 'users',
        seed: async () => {
            const { bearer } = await authenticateAs('admin');
            const target = await createUser({ email: 'target@example.com', username: 'target' });
            const id = String(target._id);
            return { path: `/users/${id}`, readPath: `/users/${id}`, bearer, id };
        },
        edit: (n) => ({ username: `edited-${n.toString()}` }),
        expected: (n) => `edited-${n.toString()}`,
        stored: (id) => userModel.findById(id).then((row) => row?.username)
    },
    {
        name: "the caller's own account",
        collection: 'users',
        seed: async () => {
            const { bearer, user } = await authenticateAs('user');
            return { path: '/account', readPath: '/account', bearer, id: String(user._id) };
        },
        edit: (n) => ({ username: `me-${n.toString()}` }),
        expected: (n) => `me-${n.toString()}`,
        stored: (id) => userModel.findById(id).then((row) => row?.username)
    },
    {
        name: 'a webhook subscription',
        collection: 'webhooksubscriptions',
        seed: async () => {
            const { bearer } = await authenticateAs('admin');
            const created = await api()
                .post('/webhooks/subscriptions')
                .set('Authorization', bearer)
                .send({ url: 'https://example.test/inbox', eventTypes: ['note.published'] })
                .expect(201);
            const id = String(created.body.id);
            const path = `/webhooks/subscriptions/${id}`;
            return { path, readPath: path, bearer, id };
        },
        deleteQuery: '',
        edit: (n) => ({ description: `edit-${n.toString()}` }),
        expected: (n) => `edit-${n.toString()}`,
        stored: (id) => webhookSubscriptionModel.findById(id).then((row) => row?.description)
    },
    {
        name: 'a language',
        collection: 'locales',
        // Addressed by its tag, versioned by its row: the one resource whose path id is not its `_id`.
        seed: async () => {
            const { bearer } = await authenticateAs('admin');
            const language = await givenLocale('pt-BR');
            const path = '/locales/pt-BR';
            return { path, readPath: path, bearer, id: String(language._id) };
        },
        edit: (n) => ({ name: `Portugues ${'x'.repeat(n)}` }),
        expected: (n) => `Portugues ${'x'.repeat(n)}`,
        stored: (id) => localeModel.findById(id).then((row) => row?.name)
    }
];

/** The counter a row has in the database, straight off the collection. */
const storedRevision = (collection: string, id: string): Promise<unknown> =>
    connection
        .collection(collection)
        .findOne({ _id: new Types.ObjectId(id) })
        .then((row) => row?.editRevision);

/**
 * A GET's `ETag` header, asserted present.
 * @throws {Error} when the response carries no ETag
 */
const etagOf = (response: { headers: Record<string, unknown> }): string => {
    const tag = response.headers.etag;
    if (typeof tag !== 'string') throw new TypeError('no ETag on the response');
    return tag;
};

/**
 * The edit part of a response's two-part `ETag` (`"<editRevision>.<digest>"`): the number a write
 * compares.
 */
const editPartOf = (response: { headers: Record<string, unknown> }): string =>
    etagOf(response).slice(1).split('.', 1)[0] ?? '';

describe.each(RESOURCES)('conditional writes on $name', (resource) => {
    it("hands out an ETag on the item read: the row's stored counter, then a body digest", async () => {
        const { readPath, bearer, id } = await resource.seed();

        const response = await api().get(readPath).set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(editPartOf(response)).toBe(String(await storedRevision(resource.collection, id)));
        // The counter is the version, not part of the representation.
        expect(response.body).not.toHaveProperty('editRevision');
    });

    it('moves the counter by one per edit, whatever the clock says', async () => {
        const { path, bearer, id } = await resource.seed();
        const before = Number(await storedRevision(resource.collection, id));

        await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);
        await api().patch(path).set('Authorization', bearer).send(resource.edit(2)).expect(200);

        expect(await storedRevision(resource.collection, id)).toBe(before + 2);
    });

    it("writes when If-Match is the tag just read, and answers the row's NEW tag", async () => {
        const { path, readPath, bearer, id } = await resource.seed();
        await resource.readyToDelete?.(id);
        const read = await api().get(readPath).set('Authorization', bearer);

        const write = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(read))
            .send(resource.edit(1));

        expect(write.status).toBe(200);
        expect(etagOf(write)).not.toBe(etagOf(read));
        expect(await resource.stored(id)).toBe(resource.expected(1));
    });

    it('answers 412 PRECONDITION_FAILED and leaves the row alone when the tag is stale', async () => {
        const { path, readPath, bearer, id } = await resource.seed();
        await resource.readyToDelete?.(id);
        const read = await api().get(readPath).set('Authorization', bearer);
        // Someone else edits first.
        await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);

        const stale = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(read))
            .send(resource.edit(2));

        expect(stale.status).toBe(412);
        expect(stale.body.errors[0].code).toBe('PRECONDITION_FAILED');
        expect(await resource.stored(id)).toBe(resource.expected(1));
    });

    it('is unconditional without the header: the old behaviour, last writer wins', async () => {
        const { path, bearer, id } = await resource.seed();

        await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);
        const second = await api().patch(path).set('Authorization', bearer).send(resource.edit(2));

        expect(second.status).toBe(200);
        expect(await resource.stored(id)).toBe(resource.expected(2));
    });

    it('accepts `*` for any existing row', async () => {
        const { path, bearer } = await resource.seed();

        const response = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', '*')
            .send(resource.edit(1));

        expect(response.status).toBe(200);
    });

    it.each(['garbage', '"unclosed', 'W/"1"'])(
        'refuses %p: a header that cannot match is never read as "no header"',
        async (header) => {
            const { path, bearer } = await resource.seed();

            const response = await api()
                .patch(path)
                .set('Authorization', bearer)
                .set('If-Match', header)
                .send(resource.edit(1));

            expect(response.status).toBe(412);
        }
    );

    it('lets exactly one of two concurrent edits through when both carry the same tag', async () => {
        const { path, readPath, bearer } = await resource.seed();
        const tag = etagOf(await api().get(readPath).set('Authorization', bearer));

        const responses = await Promise.all(
            [1, 2].map((n) =>
                api()
                    .patch(path)
                    .set('Authorization', bearer)
                    .set('If-Match', tag)
                    .send(resource.edit(n))
            )
        );

        expect(responses.map((response) => response.status).toSorted()).toEqual([200, 412]);
    });
});

describe('a language: what moves its edit tag', () => {
    it('matches a lowercase tag in the path, and answers the stored tag', async () => {
        const { readPath, bearer } = await resourceNamed('a language').seed();
        const tag = etagOf(await api().get(readPath).set('Authorization', bearer));

        const write = await api()
            .patch('/locales/pt-br')
            .set('Authorization', bearer)
            .set('If-Match', tag)
            .send({ name: 'Portugues' });

        expect(write.status).toBe(200);
    });

    it('is not moved by a dictionary write, so an open name form still saves', async () => {
        const { path, readPath, bearer, id } = await resourceNamed('a language').seed();
        const tag = etagOf(await api().get(readPath).set('Authorization', bearer));
        const before = await storedRevision('locales', id);

        await localeRepository.bumpRevision('pt-BR');
        const write = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', tag)
            .send({ name: 'Portugues' });

        expect(await storedRevision('locales', id)).toBe(Number(before) + 1);
        expect(write.status).toBe(200);
    });

    it('is moved by switching the language off, so an open form gets 412', async () => {
        const { path, readPath, bearer } = await resourceNamed('a language').seed();
        const tag = etagOf(await api().get(readPath).set('Authorization', bearer));
        await api().post('/locales/pt-BR/deactivate').set('Authorization', bearer).expect(200);

        const write = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', tag)
            .send({ name: 'Portugues' });

        expect(write.status).toBe(412);
    });
});

describe('a webhook subscription: delivery bookkeeping is not an edit', () => {
    it('keeps an earlier tag valid after a delivery failure was recorded', async () => {
        const { path, readPath, bearer, id } = await resourceNamed('a webhook subscription').seed();
        const tag = etagOf(await api().get(readPath).set('Authorization', bearer));

        await webhookSubscriptionRepository.recordOutcome(id, false);
        const write = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', tag)
            .send({ description: 'after-failure' });

        expect(write.status).toBe(200);
    });
});

/** Resources that also take a DELETE by id — the account deletes through its own two-step flow. */
const DELETABLE = RESOURCES.filter(
    // A language's delete is unconditional: its cascade removes the rows before the language.
    (resource) => resource.name !== "the caller's own account" && resource.name !== 'a language'
);

describe.each(DELETABLE)('conditional DELETE on $name', (resource) => {
    it('refuses a stale tag and keeps the row', async () => {
        const { path, readPath, bearer, id } = await resource.seed();
        await resource.readyToDelete?.(id);
        const read = await api().get(readPath).set('Authorization', bearer);
        await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);

        const response = await api()
            .delete(`${path}${resource.deleteQuery ?? '?hardDelete=true'}`)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(read));

        expect(response.status).toBe(412);
        expect(await resource.stored(id)).toBe(resource.expected(1));
    });

    it('deletes on the current tag', async () => {
        const { path, readPath, bearer, id } = await resource.seed();
        await resource.readyToDelete?.(id);
        const read = await api().get(readPath).set('Authorization', bearer);

        const response = await api()
            .delete(`${path}${resource.deleteQuery ?? '?hardDelete=true'}`)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(read));

        expect(response.status).toBe(204);
        expect(await resource.stored(id)).toBeUndefined();
    });
});

describe.each(['a user', 'a webhook subscription'])(
    'a path id typed in capitals on %s is the same row for If-Match',
    (name) => {
        /** Seeds the row, reads its tag, lets someone else edit, and returns the capitals path. */
        const staleInCapitals = async () => {
            const resource = resourceNamed(name);
            const { path, readPath, bearer, id } = await resource.seed();
            const tag = etagOf(await api().get(readPath).set('Authorization', bearer));
            await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);
            // A letterless id would pass untouched and prove nothing.
            expect(id.toUpperCase()).not.toBe(id);

            return { resource, typed: path.replace(id, () => id.toUpperCase()), bearer, tag, id };
        };

        it('answers 412 to a stale PATCH and keeps the row', async () => {
            const { resource, typed, bearer, tag, id } = await staleInCapitals();

            const stale = await api()
                .patch(typed)
                .set('Authorization', bearer)
                .set('If-Match', tag)
                .send(resource.edit(2));

            expect(stale.status).toBe(412);
            expect(stale.body.errors[0].code).toBe('PRECONDITION_FAILED');
            expect(await resource.stored(id)).toBe(resource.expected(1));
        });

        it('answers 412 to a stale DELETE and keeps the row', async () => {
            const { resource, typed, bearer, tag, id } = await staleInCapitals();

            const stale = await api()
                .delete(`${typed}${resource.deleteQuery ?? '?hardDelete=true'}`)
                .set('Authorization', bearer)
                .set('If-Match', tag);

            expect(stale.status).toBe(412);
            expect(await resource.stored(id)).toBe(resource.expected(1));
        });
    }
);

describe('a user PUT with the path id typed in capitals', () => {
    it('answers 412 to a stale tag and keeps the row', async () => {
        const resource = resourceNamed('a user');
        const { path, readPath, bearer, id } = await resource.seed();
        const tag = etagOf(await api().get(readPath).set('Authorization', bearer));
        await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);
        expect(id.toUpperCase()).not.toBe(id);

        const stale = await api()
            .put(`/users/${id.toUpperCase()}`)
            .set('Authorization', bearer)
            .set('If-Match', tag)
            .send(resource.edit(2));

        expect(stale.status).toBe(412);
        expect(await resource.stored(id)).toBe(resource.expected(1));
    });
});

describe('a user whose role is handed out at the door', () => {
    it('moves the ETag, so an edit holding the old tag is refused', async () => {
        const { bearer } = await authenticateAs('admin');
        const target = await createUser({ email: 'target@example.com', username: 'target' });
        const path = `/users/${String(target._id)}`;
        const before = etagOf(await api().get(path).set('Authorization', bearer));

        const granted = await api()
            .post(`${path}/assign-role`)
            .set('Authorization', bearer)
            .send({ role: 'support' });
        const stale = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', before)
            .send({ username: 'late-edit' });

        expect(granted.status).toBe(200);
        expect(etagOf(await api().get(path).set('Authorization', bearer))).not.toBe(before);
        expect(stale.status).toBe(412);
    });

    it('is a state guard, not a fence: a repeat is a 409 and a different role is accepted', async () => {
        const { bearer } = await authenticateAs('admin');
        const target = await createUser({ email: 'target@example.com', username: 'target' });
        const door = `/users/${String(target._id)}/assign-role`;
        const assign = (role: string) =>
            api().post(door).set('Authorization', bearer).send({ role });

        const first = await assign('support');
        const repeat = await assign('support');
        const other = await assign('manager');
        const statuses = [first.status, repeat.status, other.status];

        expect(statuses).toEqual([200, 409, 200]);
    });
});

/** `days` days from now. */
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);

/** Loads a fresh target, reads its tag, applies `change`, then PATCHes with the old tag. */
const patchAfter = async (change: (id: string) => Promise<unknown>) => {
    const { bearer } = await authenticateAs('admin');
    const target = await createUser({ email: 'target@example.com', username: 'target' });
    const id = String(target._id);
    const path = `/users/${id}`;
    const tag = etagOf(await api().get(path).set('Authorization', bearer));

    await change(id);
    return api()
        .patch(path)
        .set('Authorization', bearer)
        .set('If-Match', tag)
        .send({ username: 'after-change' });
};

/** Runs the account's password write on a freshly loaded document. */
const setPasswordOf = async (id: string, extra?: (user: UserDocument) => void) => {
    const loaded = await userRepository.findById(id);
    if (!loaded) throw new Error('seeded user missing');
    extra?.(loaded);
    return setPassword(loaded, 'A-new-Passw0rd!x');
};

describe('writes that are not an edit leave the tag alone', () => {
    describe('on a user', () => {
        it('keeps the tag through a password change', async () => {
            const write = await patchAfter((id) => setPasswordOf(id));

            expect(write.status).toBe(200);
        });

        it('moves the tag when the same write re-stamps the verified address (a reset)', async () => {
            const write = await patchAfter((id) =>
                setPasswordOf(id, (user) => {
                    user.verifiedAt = new Date();
                })
            );

            expect(write.status).toBe(412);
        });

        it('keeps the tag through the reaper warning', async () => {
            const write = await patchAfter((id) =>
                userRepository.markInactivityWarned(id, new Date())
            );

            expect(write.status).toBe(200);
        });

        it('keeps the tag through an unconfirmed account’s clock: start, reminder, postponement', async () => {
            const write = await patchAfter(async (id) => {
                await accountUserService.startUnverifiedClock(id, {
                    unverifiedDueAt: inDays(1),
                    unverifiedRemindersDue: [inDays(-1)]
                });
                const claimed = await withTransaction((session) =>
                    accountUserService.claimUnverifiedReminder(id, new Date(), session)
                );
                // The three writes really landed: a refused one would pass this case for nothing.
                expect(claimed).not.toBeNull();
                const moved = await withTransaction((session) =>
                    accountUserService.postponeUnverified(id, inDays(3), session)
                );
                expect(moved).toBeInstanceOf(Date);
            });

            expect(write.status).toBe(200);
        });
    });
});

describe('a hard delete is fenced, not only checked', () => {
    it('keeps a row edited between the load and the delete', async () => {
        const target = await createUser({ email: 'fence@example.com', username: 'fence' });
        const loaded = await userRepository.findById(String(target._id));
        if (!loaded) throw new Error('seeded user missing');
        const tag = etagFor(versionOf(loaded) ?? 0, 'x');
        // Another writer lands after the service loaded the row.
        await userModel.updateOne({ _id: target._id }, { $set: { username: 'moved' } });

        await expect(
            runWithPrecondition({ id: String(target._id), etags: [tag] }, () =>
                userRepository.deleteOne(loaded)
            )
        ).rejects.toBeInstanceOf(PreconditionFailedError);

        expect(await userModel.findById(target._id)).not.toBeNull();
    });
});

describe('PUT', () => {
    // A PUT is the same precondition as a PATCH.
    it('is refused with 412 on a stale tag, and writes on the current one', async () => {
        const { bearer } = await authenticateAs('admin');
        const target = await createUser({ email: 'target@example.com', username: 'target' });
        const path = `/users/${String(target._id)}`;
        const read = await api().get(path).set('Authorization', bearer);
        await api()
            .patch(path)
            .set('Authorization', bearer)
            .send({ username: 'first' })
            .expect(200);

        const stale = await api()
            .put(path)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(read))
            .send({ username: 'stale' });
        const current = await api().get(path).set('Authorization', bearer);
        const fresh = await api()
            .put(path)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(current))
            .send({ username: 'fresh' });

        expect(stale.status).toBe(412);
        expect(fresh.status).toBe(200);
        const stored = await userModel.findById(target._id);
        expect(stored?.username).toBe('fresh');
    });

    it('answers no validator, neither a tag nor a modification date (RFC 9110 §9.3.4)', async () => {
        const { bearer } = await authenticateAs('admin');
        const target = await createUser({ email: 'target@example.com', username: 'target' });

        const put = await api()
            .put(`/users/${String(target._id)}`)
            .set('Authorization', bearer)
            .send({ username: 'putname' });

        expect(put.status).toBe(200);
        expect(put.headers).not.toHaveProperty('etag');
        expect(put.headers).not.toHaveProperty('last-modified');
    });
});

describe('a save is fenced, not only checked', () => {
    it('does not overwrite a row edited between the load and the save', async () => {
        const target = await createUser({ email: 'fence-save@example.com', username: 'fence' });
        const loaded = await userRepository.findById(String(target._id));
        if (!loaded) throw new Error('seeded user missing');
        const tag = etagFor(versionOf(loaded) ?? 0, 'x');
        // Another writer lands after the service loaded the row: its tag is the same until then.
        await userModel.updateOne({ _id: target._id }, { $set: { username: 'theirs' } });
        loaded.username = 'mine';

        await expect(
            runWithPrecondition({ id: String(target._id), etags: [tag] }, () =>
                userRepository.save(loaded)
            )
        ).rejects.toBeInstanceOf(PreconditionFailedError);

        const stored = await userModel.findById(target._id);
        expect(stored?.username).toBe('theirs');
    });
});

/**
 * One of {@link RESOURCES} by name.
 * @throws {Error} when no resource has that name
 */
const resourceNamed = (name: string): Resource => {
    const found = RESOURCES.find((resource) => resource.name === name);
    if (!found) throw new Error(`no resource named ${name}`);
    return found;
};

describe('the ETag is two parts: reads compare all of it, writes the edit part', () => {
    it('answers an empty 304 to a matching If-None-Match, keeping the ETag', async () => {
        const { readPath, bearer } = await resourceNamed('a user').seed();
        const first = await api().get(readPath).set('Authorization', bearer);

        const second = await api()
            .get(readPath)
            .set('Authorization', bearer)
            .set('If-None-Match', etagOf(first));

        expect(second.status).toBe(304);
        expect(second.text).toBe('');
        expect(etagOf(second)).toBe(etagOf(first));
    });

    it('refuses an If-Match whose edit part is old, even with the current digest', async () => {
        const { path, readPath, bearer } = await resourceNamed('a user').seed();
        const old = etagOf(await api().get(readPath).set('Authorization', bearer));
        await api()
            .patch(path)
            .set('Authorization', bearer)
            .send({ username: 'moved' })
            .expect(200);

        const write = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', old)
            .send({ username: 'mine' });

        expect(write.status).toBe(412);
    });
});
