/**
 * @module
 * A draft language's example text is written, stored and listed for the editor, and never reaches
 * a visitor or a customer.
 *
 * The core twin of `tests/integration/draft-language-never-leaks.test.ts`, whose doors are the
 * shop's back-in-stock mail and event and the product service's copied names. Here the doors are
 * the example's own: the editor's translations door lists the draft row, every other reader's answer carries
 * none of it, and a staff preview just before leaves what a visitor reads alone.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { createUser } from '@modules/users/tests/factories';
import { createExample } from '@modules/example/tests/factories';
import { givenLocale } from '@modules/locales/tests/factories';
import { localeService } from '@modules/locales/services';
import { resolveTranslatables, registerModules } from '@kernel/registry';
import { resetDomainEvents } from '@kernel/events';
import { ExampleStatus } from '@types';
import { enabledModules } from '../../src/modules';

setupTestDb();

beforeEach(() => {
    resetDomainEvents();
    registerModules(enabledModules);
    localeService.setTranslatables(resolveTranslatables(enabledModules));
});

afterAll(() => {
    localeService.setTranslatables({});
});

/** The title nobody but an editor may read. */
const DRAFT_TITLE = 'Tazza segreta';

/** An example with an English column title, a live Italian row and a DRAFT French row. */
const exampleWithDraftFrench = async () => {
    await givenLocale('en');
    await givenLocale('it');
    await givenLocale('fr', { active: false });
    const owner = await createUser({ email: 'author@example.test', username: 'author' });
    const example = await createExample({
        userId: String(owner._id),
        title: 'Blue mug',
        status: ExampleStatus.published,
        publishedAt: new Date()
    });
    const id = String(example._id);
    await localeService.updateEntityTranslations('example', id, {
        it: { fields: { title: 'Tazza blu' } },
        fr: { fields: { title: DRAFT_TITLE } }
    });
    return id;
};

describe('every reader but the editor', () => {
    it.each(['en', 'it', 'fr'])(
        'never reads the draft title when asking for %s',
        async (language) => {
            const id = await exampleWithDraftFrench();
            const { bearer } = await authenticateAsRole('customer');

            const visitor = await api().get(`/examples/${id}`).set('Accept-Language', language);
            const customer = await api()
                .get(`/examples/${id}`)
                .set('Authorization', bearer)
                .set('Accept-Language', language);

            expect(JSON.stringify([visitor.body, customer.body])).not.toContain(DRAFT_TITLE);
        }
    );

    it('takes the draft in once the language goes live', async () => {
        const id = await exampleWithDraftFrench();

        await localeService.activateLanguage('fr');
        const response = await api().get(`/examples/${id}`).set('Accept-Language', 'fr');

        expect(response.body.title).toBe(DRAFT_TITLE);
    });
});

describe('the editor', () => {
    it('still lists the draft row in translations', async () => {
        const id = await exampleWithDraftFrench();
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .get(`/locales/translations/example/${id}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.translations).toContainEqual(
            expect.objectContaining({ locale: 'fr', fields: { title: DRAFT_TITLE } })
        );
    });
});

describe('a staff preview just before a visitor’s read', () => {
    it('does not change what the visitor reads', async () => {
        const id = await exampleWithDraftFrench();
        const { bearer } = await authenticateAs('admin');
        const before = await api().get(`/examples/${id}`).set('Accept-Language', 'fr');

        const preview = await api()
            .get(`/examples/${id}`)
            .set('Authorization', bearer)
            .set('Accept-Language', 'fr');
        const after = await api().get(`/examples/${id}`).set('Accept-Language', 'fr');

        // The preview itself works for staff, and leaves the served answer alone.
        expect(preview.status).toBe(200);
        expect(after.body).toEqual(before.body);
        expect(JSON.stringify(after.body)).not.toContain(DRAFT_TITLE);
    });
});
