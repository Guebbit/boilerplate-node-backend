// requires-module: account, notes, locales
/**
 * @module
 * The data export carries a note's titles in the languages the site is served in, as a courtesy
 * to whoever reads the file, and nothing else about its translations.
 *
 * The flow crosses `account`, `notes` and `locales`, none of which depends on the others, so it
 * lives here. The strict contract judge reads the downloaded document.
 *
 *   in       the served language's title, under `translations`
 *   never    a draft language's title, the translator, another person's note
 *   stale    a list in memory that still serves a language the database has switched off
 *
 * @see docs/modules/notes.md#personal-data
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { requestAndDownloadExport } from '@tests/account-export';
import { emptyFileSandbox } from '@tests/file-sandbox';
import { textOf } from '@tests/erasure-sweep';
import { createNote } from '@modules/notes/tests/factories';
import { givenLocale } from '@modules/locales/tests/factories';
import { localeService } from '@modules/locales/services';
import { resolveTranslatables, registerModules } from '@kernel/registry';
import { resetDomainEvents } from '@kernel/events';
import {
    refreshLocaleOverrides,
    resetServedLanguages,
    setServedLanguages
} from '@infrastructure/i18n';
import { NoteStatus } from '@types';
import { settleInlineExports } from '@modules/account/services/export';
import { enabledModules } from '../../src/modules';

setupTestDb();

beforeEach(() => {
    resetDomainEvents();
    registerModules(enabledModules);
    localeService.setTranslatables(resolveTranslatables(enabledModules));
});

// A requested export is built in the background and written to the sandbox: wait, then empty it.
afterEach(() => {
    resetServedLanguages();
    return settleInlineExports().then(emptyFileSandbox);
});

afterAll(() => {
    localeService.setTranslatables({});
});

/** The served-language title the owner's file carries. */
const ITALIAN_TITLE = 'Tazza blu';

/** The title of a language the deployment has switched off: it is in no export. */
const FRENCH_TITLE = 'Tasse secrète';

/** The title of a note that is not the subject's: it is in no export. */
const OTHER_ITALIAN_TITLE = 'Gatto nero';

/**
 * Two notes with an Italian row and a draft French row each, written by an admin through the
 * translations door, one owned by the customer and one by someone else.
 *
 * @returns the customer's bearer, the admin, and the ids the file must not name
 */
const givenTranslatedNotes = async () => {
    await givenLocale('en');
    await givenLocale('it');
    await givenLocale('fr', { active: false });
    const admin = await authenticateAs('admin');
    const customer = await authenticateAs('user');
    const other = await authenticateAsRole('customer');
    const mine = await createNote({
        userId: customer.user.id,
        title: 'Blue mug',
        status: NoteStatus.published,
        publishedAt: new Date()
    });
    const theirs = await createNote({ userId: other.user.id, title: 'Black cat' });
    const write = (id: string, it: string, fr: string) =>
        api()
            .patch(`/locales/translations/note/${id}`)
            .set('Authorization', admin.bearer)
            .send({
                it: { fields: { title: it }, origin: 'human' },
                fr: { fields: { title: fr }, origin: 'human' }
            })
            .then((response) => expect(response.status).toBe(200));
    await write(String(mine._id), ITALIAN_TITLE, FRENCH_TITLE);
    await write(String(theirs._id), OTHER_ITALIAN_TITLE, 'Chat noir');
    await refreshLocaleOverrides();
    return { customer, admin, mineId: String(mine._id), theirsId: String(theirs._id) };
};

describe("an owner's export of a note with translated titles", () => {
    it('carries the served language and names no draft language, translator or stranger', async () => {
        const { customer, admin, mineId, theirsId } = await givenTranslatedNotes();

        const { data } = await requestAndDownloadExport(customer.bearer);

        expect(data.notes).toEqual([
            expect.objectContaining({ id: mineId, translations: { it: { title: ITALIAN_TITLE } } })
        ]);
        const text = textOf(data);
        const absent = [
            FRENCH_TITLE,
            OTHER_ITALIAN_TITLE,
            admin.user.id,
            admin.user.email,
            theirsId
        ];
        expect(absent.filter((needle) => text.includes(needle.toLowerCase()))).toEqual([]);
    });

    it('does not read a language the database has switched off, whatever this process still lists', async () => {
        const { customer } = await givenTranslatedNotes();
        setServedLanguages(['it', 'fr'], []);

        const { data } = await requestAndDownloadExport(customer.bearer);

        const text = textOf(data);
        expect(text).toContain(ITALIAN_TITLE.toLowerCase());
        expect(text).not.toContain(FRENCH_TITLE.toLowerCase());
    });
});
