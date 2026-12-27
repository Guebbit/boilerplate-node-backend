/**
 * @module
 * A real `pat_…` token over the real chain writes notes as its owner, and reads no further than
 * they do: the rule's `$caller.id` resolves to the person, not to the token. A key is the opposite
 * case (`notes-by-api-key.test.ts`). Notes is standalone (`dependsOn: []`), so the flow is the
 * system's.
 *
 * @see docs/modules/personal-tokens.md#the-token
 */

import { Types } from 'mongoose';
import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { armAuthenticator } from '@tests/authenticator';
import { createNote, fieldOf } from '@modules/notes/tests/factories';
import { createUser } from '@modules/users/tests/factories';
import { personalTokenFor, personalTokensModule } from '@modules/personal-tokens/tests/factories';

setupTestDb();
personalTokensModule.onRegistered?.();

/** The `Authorization` header of a token. */
const bearerOf = (secret: string): string => `Bearer ${secret}`;

/** An editor, whose role authors notes, and a token of theirs holding `permissions`. */
const editorsToken = async (permissions: string[]) => {
    const user = await createUser({ verifiedAt: new Date() }, 'editor');
    // A staff role grants nothing until an app is armed, the token's owner included.
    await armAuthenticator(user.id);
    const token = await personalTokenFor(user.id, permissions);
    return { user, token };
};

describe('a personal token holding a note rule', () => {
    it('creates a note stored under its owner', async () => {
        const { user, token } = await editorsToken(['create:Note']);

        const response = await api()
            .post('/notes')
            .set('Authorization', bearerOf(token.secret))
            .send({ title: 'By token', body: 'Written by my script' });

        expect(response.status).toBe(201);
        expect(String(await fieldOf(String(response.body.id), 'userId'))).toBe(user.id);
    });

    it('reads its owner’s draft, and gets 404 on another person’s', async () => {
        const { user, token } = await editorsToken(['read:Note']);
        const own = await createNote({ userId: user.id, title: 'Mine' });
        const foreign = await createNote({
            userId: new Types.ObjectId().toHexString(),
            title: 'Theirs'
        });

        const mine = await api()
            .get(`/notes/${String(own._id)}`)
            .set('Authorization', bearerOf(token.secret));
        const theirs = await api()
            .get(`/notes/${String(foreign._id)}`)
            .set('Authorization', bearerOf(token.secret));

        expect(mine.status).toBe(200);
        expect(theirs.status).toBe(404);
    });
});
