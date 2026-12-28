/**
 * @module
 * A create, a restore or an action answers the resource's REAL tag and names it in
 * `Content-Location` (RFC 9110 §8.8.3, §15.3.2, §6.4.2 rule 7), so the next edit needs no read —
 * proved on the core resources: users, notes, webhook subscriptions, languages, dictionary entries
 * and the caller's own account.
 *
 * The shared census is `@tests/etag-answers`.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { createUser, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { EDITS, post, taggedWrites, type Door } from '@tests/etag-answers';

setupTestDb();

/** A fresh user the admin may act on. */
const targetOf = (): Promise<string> =>
    createUser({ email: 'target@example.com', username: 'target' }).then((user) =>
        String(user._id)
    );

/** A user door: an admin posts `path` to a fresh user and reads the user back. */
const userDoor = (name: string, path: string, body?: Record<string, unknown>): Door => ({
    name,
    run: async () => {
        const { bearer } = await authenticateAs('admin');
        const id = await targetOf();
        const answer = await post(`/users/${id}${path}`, bearer, body);
        return { answer, resource: `/users/${id}`, bearer, edit: EDITS.user };
    }
});

/** A door that needs the user to be deactivated (or deleted) first. */
const userAfter = (name: string, setup: 'deactivate' | 'delete', path: string): Door => ({
    name,
    run: async () => {
        const { bearer } = await authenticateAs('admin');
        const id = await targetOf();
        if (setup === 'deactivate') await post(`/users/${id}/deactivate`, bearer).expect(200);
        else await api().delete(`/users/${id}`).set('Authorization', bearer).expect(204);
        const answer = await post(`/users/${id}${path}`, bearer);
        return { answer, resource: `/users/${id}`, bearer, edit: EDITS.user };
    }
});

/** A language door: an admin registers `pt`, switches it off first when the door is `activate`. */
const languageDoor = (name: string, move: 'activate' | 'deactivate'): Door => ({
    name,
    run: async () => {
        const { bearer } = await authenticateAs('admin');
        await post('/locales', bearer, {
            tag: 'pt',
            name: 'Portuguese',
            nativeName: 'Português'
        }).expect(201);
        if (move === 'activate') await post('/locales/pt/deactivate', bearer).expect(200);
        const answer = await post(`/locales/pt/${move}`, bearer);
        return { answer, resource: '/locales/pt', bearer, edit: EDITS.language };
    }
});

/** The doors that write a core resource, one per family of answer. */
const CORE_DOORS: Door[] = [
    {
        name: 'POST /users (a create)',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const answer = await post('/users', bearer, {
                email: 'located@example.com',
                username: 'located'
            });
            return {
                answer,
                resource: answer.headers['content-location'],
                bearer,
                edit: EDITS.user
            };
        }
    },
    userDoor('POST /users/{id}/assign-role', '/assign-role', { role: 'support' }),
    userDoor('POST /users/{id}/deactivate', '/deactivate'),
    userAfter('POST /users/{id}/activate', 'deactivate', '/activate'),
    userAfter('POST /users/{id}/restore', 'delete', '/restore'),
    {
        name: 'POST /notes (a create)',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const answer = await post('/notes', bearer, { title: 'First', body: 'Hello' });
            return {
                answer,
                resource: answer.headers['content-location'],
                bearer,
                edit: EDITS.note
            };
        }
    },
    {
        name: 'POST /notes/{id}/publish',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const created = await post('/notes', bearer, { title: 'First', body: 'Hello' });
            const resource = created.headers['content-location'];
            const answer = await post(`${resource}/publish`, bearer);
            return { answer, resource, bearer, edit: EDITS.note };
        }
    },
    {
        name: 'POST /webhooks/subscriptions (a create)',
        run: async () => {
            const { bearer } = await authenticateAsRole('manager');
            const answer = await post('/webhooks/subscriptions', bearer, {
                url: 'https://example.test/inbox',
                eventTypes: ['note.published']
            });
            return {
                answer,
                resource: answer.headers['content-location'],
                bearer,
                edit: EDITS.subscription
            };
        }
    },
    {
        name: 'POST /webhooks/subscriptions/{id}/secrets (a rotation)',
        run: async () => {
            const { bearer } = await authenticateAsRole('manager');
            const created = await post('/webhooks/subscriptions', bearer, {
                url: 'https://example.test/inbox',
                eventTypes: ['note.published']
            });
            const resource = created.headers['content-location'];
            const answer = await post(`${resource}/secrets`, bearer);
            return { answer, resource, bearer, edit: EDITS.subscription };
        }
    },
    languageDoor('POST /locales/{locale}/deactivate', 'deactivate'),
    languageDoor('POST /locales/{locale}/activate', 'activate'),
    {
        name: 'POST /account/email-change',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const answer = await post('/account/email-change', bearer, {
                email: 'moved@example.com'
            });
            return { answer, resource: '/account', bearer, edit: EDITS.account };
        }
    },
    {
        name: 'POST /webhooks/subscriptions/{id}/disable',
        run: async () => {
            const { bearer } = await authenticateAsRole('manager');
            const created = await post('/webhooks/subscriptions', bearer, {
                url: 'https://example.test/inbox',
                eventTypes: ['note.published']
            });
            const resource = created.headers['content-location'];
            const answer = await post(`${resource}/disable`, bearer);
            return { answer, resource, bearer, edit: EDITS.subscription };
        }
    },
    {
        name: 'POST /webhooks/subscriptions/{id}/enable',
        run: async () => {
            const { bearer } = await authenticateAsRole('manager');
            const created = await post('/webhooks/subscriptions', bearer, {
                url: 'https://example.test/inbox',
                eventTypes: ['note.published']
            });
            const resource = created.headers['content-location'];
            await post(`${resource}/disable`, bearer).expect(200);
            const answer = await post(`${resource}/enable`, bearer);
            return { answer, resource, bearer, edit: EDITS.subscription };
        }
    },
    {
        name: 'POST /notes/{id}/archive',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const created = await post('/notes', bearer, { title: 'First', body: 'Hello' });
            const resource = created.headers['content-location'];
            await post(`${resource}/publish`, bearer).expect(200);
            const answer = await post(`${resource}/archive`, bearer);
            return { answer, resource, bearer, edit: EDITS.note };
        }
    },
    {
        name: 'POST /users/{id}/revoke-role',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const id = await targetOf();
            await post(`/users/${id}/assign-role`, bearer, { role: 'support' }).expect(200);
            const answer = await post(`/users/${id}/revoke-role`, bearer);
            return { answer, resource: `/users/${id}`, bearer, edit: EDITS.user };
        }
    },
    {
        name: 'POST /notes/{id}/unarchive',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const created = await post('/notes', bearer, { title: 'First', body: 'Hello' });
            const resource = created.headers['content-location'];
            await post(`${resource}/publish`, bearer).expect(200);
            await post(`${resource}/archive`, bearer).expect(200);
            const answer = await post(`${resource}/unarchive`, bearer);
            return { answer, resource, bearer, edit: EDITS.note };
        }
    },
    {
        name: 'POST /locales (a create)',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const answer = await post('/locales', bearer, {
                tag: 'pt',
                name: 'Portuguese',
                nativeName: 'Português'
            });
            return {
                answer,
                resource: answer.headers['content-location'],
                bearer,
                edit: EDITS.language
            };
        }
    },
    {
        name: 'POST /locales/{locale}/apps/{app}/entries (a create)',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            await post('/locales', bearer, {
                tag: 'pt',
                name: 'Portuguese',
                nativeName: 'Português'
            }).expect(201);
            const answer = await post('/locales/pt/apps/demo-fe/entries', bearer, {
                key: 'cart.title',
                value: 'Carrinho'
            });
            return {
                answer,
                resource: answer.headers['content-location'],
                bearer,
                edit: EDITS.entry,
                verb: 'put'
            };
        }
    }
];

/** The operation each core door exercises, which the contract walk holds the spec to. */
const CORE_DOOR_OPERATIONS: Record<string, string> = {
    'POST /users (a create)': 'createUser',
    'POST /locales/{locale}/apps/{app}/entries (a create)': 'createLocaleEntry',
    'POST /users/{id}/assign-role': 'assignUserRole',
    'POST /users/{id}/deactivate': 'deactivateUserById',
    'POST /users/{id}/activate': 'activateUserById',
    'POST /users/{id}/restore': 'restoreUserById',
    'POST /notes (a create)': 'createNote',
    'POST /notes/{id}/publish': 'publishNote',
    'POST /notes/{id}/archive': 'archiveNote',
    'POST /webhooks/subscriptions (a create)': 'createWebhookSubscription',
    'POST /webhooks/subscriptions/{id}/secrets (a rotation)': 'createWebhookSubscriptionSecret',
    'POST /webhooks/subscriptions/{id}/enable': 'enableWebhookSubscription',
    'POST /webhooks/subscriptions/{id}/disable': 'disableWebhookSubscription',
    'POST /locales/{locale}/deactivate': 'deactivateLocale',
    'POST /locales/{locale}/activate': 'activateLocale',
    'POST /locales (a create)': 'createLocale',
    'POST /users/{id}/revoke-role': 'revokeUserRole',
    'POST /notes/{id}/unarchive': 'unarchiveNote',
    'POST /account/email-change': 'requestEmailChange'
};

describe('a create, a restore or an action answers the real tag of the resource it names', () => {
    it.each(CORE_DOORS)('$name', async ({ run }) => {
        const { answer, resource, bearer, edit, verb } = await run();

        expect(answer.status).toBeLessThan(300);
        expect(answer.headers['content-location']).toBe(resource);
        const tag = answer.headers.etag;

        // The tag is accepted as If-Match on the resource it names: Express's byte-hash would 412.
        await api()
            [verb ?? 'patch'](resource)
            .set('Authorization', bearer)
            .set('If-Match', tag)
            .send(edit)
            .expect(200);
    });
});

/**
 * Doors whose body no GET repeats byte for byte: a subscription's create and rotation carry the
 * one-time secret, and the account read moves its own digest on every call (`lastActiveAt`).
 */
const NOT_REPEATED_BY_A_GET = new Set([
    'POST /webhooks/subscriptions (a create)',
    'POST /webhooks/subscriptions/{id}/secrets (a rotation)',
    'POST /account/email-change'
]);

describe('the answer is what a GET on its Content-Location returns right after (RFC 9110 §8.7)', () => {
    // The tag is a digest of the exact body, so equal tags mean equal bodies.
    it.each(CORE_DOORS.filter(({ name }) => !NOT_REPEATED_BY_A_GET.has(name)))(
        '$name',
        async ({ run }) => {
            const { answer, resource, bearer } = await run();

            const read = await api().get(resource).set('Authorization', bearer);

            expect(read.headers.etag).toBe(answer.headers.etag);
        }
    );
});

describe('the contract: every core write that answers a versioned resource declares its tag', () => {
    const { versioned, writes } = taggedWrites();

    it('finds versioned resources to hold writes against', () => {
        // A walk that matches nothing would pass vacuously.
        expect(versioned.size).toBeGreaterThan(3);
    });

    it('has a door for every POST it holds', () => {
        const doors = new Set(Object.values(CORE_DOOR_OPERATIONS));
        const unproven = writes
            // An edit's own answer is held by `tests/contract/write-methods.test.ts`.
            .filter(({ method }) => method === 'post')
            .filter(({ operationId }) => !doors.has(operationId))
            .map(({ operationId }) => operationId);

        expect(unproven).toEqual([]);
        // A walk that saw no write would pass vacuously.
        expect(writes.filter(({ method }) => method === 'post').length).toBeGreaterThan(10);
    });

    it('names only doors that exist', () => {
        expect(Object.keys(CORE_DOOR_OPERATIONS).toSorted()).toEqual(
            CORE_DOORS.map(({ name }) => name).toSorted()
        );
    });

    it.each(writes)('$method $operationId', ({ method, sent }) => {
        // A PATCH is a write on the resource's own URI, so it needs no `Content-Location`.
        const expected = method === 'patch' ? ['etag'] : ['etag', 'content-location'];

        expect(sent).toEqual(expect.arrayContaining(expected));
    });
});

describe('a write that answers no resource of its own carries no tag', () => {
    it('answers a search, which Express would hash, without an ETag', async () => {
        const { bearer } = await authenticateAs('admin');

        const answer = await post('/notes/search', bearer).send({}).expect(200);

        expect(answer.headers).not.toHaveProperty('etag');
        expect(answer.headers).not.toHaveProperty('content-location');
    });

    it('answers a users search, which Express would hash, without an ETag', async () => {
        const { bearer } = await authenticateAs('admin');

        const answer = await post('/users/search', bearer).expect(200);

        expect(answer.headers).not.toHaveProperty('etag');
        expect(answer.headers).not.toHaveProperty('content-location');
    });

    it('answers a signup, real or not, tagless (nothing to edit yet)', async () => {
        const answer = await api().post('/account/signup').send({
            email: 'joiner@example.com',
            username: 'joiner',
            password: PLAIN_PASSWORD,
            passwordConfirm: PLAIN_PASSWORD,
            termsAccepted: true
        });

        expect(answer.status).toBe(201);
        expect(answer.headers).not.toHaveProperty('etag');
        expect(answer.headers).not.toHaveProperty('content-location');
    });
});

describe('an idempotent replay of a create keeps its tag and its Content-Location', () => {
    it('sends both again, marked as a replay', async () => {
        const { bearer } = await authenticateAs('admin');
        const send = () =>
            api()
                .post('/notes')
                .set('Authorization', bearer)
                .set('Idempotency-Key', 'tagged-create-1')
                .send({ title: 'First', body: 'Hello' });

        const first = await send();
        const second = await send();

        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.headers.etag).toBe(first.headers.etag);
        expect(second.headers['content-location']).toBe(first.headers['content-location']);
    });
});
