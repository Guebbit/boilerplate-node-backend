/**
 * @module
 * The write paths, driven against a real database. These are unit tests in this repo's sense — no
 * HTTP, no auth — but need Mongo, because every property here is one an in-memory fake would
 * satisfy by construction: the revision counter moving with the write, a cascade spanning two
 * collections, an import's effect on rows it was not given.
 */

import { MongoServerError } from 'mongodb';
import { Types } from 'mongoose';
import { BACKEND, FRONTEND } from '../unit/apps.fixture';
import { setupTestDb } from '@tests/setup-test-db';
import { asStub } from '@tests/stub';
import {
    etagOf,
    PreconditionFailedError,
    runWithPrecondition
} from '@infrastructure/persistence/versioning';
import { makeLocale, makeLocaleEntry } from '@modules/locales/factories';
import {
    localeEntryRepository,
    localeRepository,
    translationRepository
} from '@modules/locales/repository';
import { localeEntryModel, localeModel, type LocaleDocument } from '@modules/locales/model';
import { localeService } from '@modules/locales/services';

setupTestDb();

/** The deployment's fallback locale in every environment this suite runs in — see `.env-example`. */
const FALLBACK = 'en';

/** A language and, optionally, some of its strings — the setup every case below starts from. */
const givenLanguage = async (
    tag: string,
    entries: Record<string, string> = {},
    overrides: { active?: boolean } = {}
) => {
    const language = await localeRepository.create(
        makeLocale({ tag, name: tag, nativeName: tag, ...overrides })
    );

    for (const [key, value] of Object.entries(entries))
        await localeEntryRepository.create(
            makeLocaleEntry({ locale: tag, app: FRONTEND, key, value })
        );

    return language;
};

/** One row in one app, written past the service so the app is exactly what a test says. */
const givenEntry = (locale: string, app: string, key: string, value: string) =>
    localeEntryRepository.create(makeLocaleEntry({ locale, app, key, value }));

/** Every stored value of one language's frontend app, by key. */
const valuesOf = (tag: string): Promise<Map<string, string>> =>
    localeEntryRepository
        .listEntries(tag, FRONTEND)
        .then((rows) => new Map(rows.map(({ key, value }) => [key, value])));

/** The language's revision as stored right now. */
const revisionOf = async (tag: string): Promise<number> => {
    const language = await localeRepository.findByTag(tag);
    return language?.revision ?? -1;
};

/** Makes the next counter bump fail, as a database error would. */
const failNextBump = () =>
    jest.spyOn(localeModel, 'findOneAndUpdate').mockImplementationOnce(() => {
        throw new Error('bump failed');
    });

describe('an entry write and its bump are one transaction', () => {
    /**
     * An import's `If-Match` fences on the counter. A row that landed before a bump that never did
     * would let a stale import slip past the fence, so a failed bump must take its row with it.
     */
    afterEach(() => jest.restoreAllMocks());

    it('leaves no new row behind when the bump fails', async () => {
        await givenLanguage('es');
        failNextBump();

        await expect(
            localeEntryRepository.createEntry('es', FRONTEND, { key: 'cart.title', value: 'x' })
        ).rejects.toThrow('bump failed');

        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual([]);
    });

    it('leaves the old value behind when the bump fails', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        const entry = await localeEntryRepository.findOne({ locale: 'es' });
        failNextBump();

        await expect(localeEntryRepository.saveEntryValue(entry!, 'Tu carrito')).rejects.toThrow(
            'bump failed'
        );

        const values = await valuesOf('es');
        expect(values.get('cart.title')).toBe('Carrito');
    });

    it('leaves the row in place when the bump of its removal fails', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        const entry = await localeEntryRepository.findOne({ locale: 'es' });
        failNextBump();

        await expect(localeEntryRepository.removeEntry(entry!)).rejects.toThrow('bump failed');

        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual(['cart.title']);
    });
});

describe('the revision counter', () => {
    /**
     * The counter is a client's only signal that a dictionary it holds is stale. A write path that
     * forgot to move it would leave every client serving yesterday's translation forever, and
     * nothing else in this repo would notice — so each of the five write paths is asserted
     * separately rather than as "writing bumps it".
     */
    it('moves when a key is added', async () => {
        await givenLanguage('es');

        await localeEntryRepository.createEntry('es', FRONTEND, {
            key: 'cart.title',
            value: 'Carrito'
        });

        expect(await revisionOf('es')).toBe(1);
    });

    it('moves when a value is edited', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        const entry = await localeEntryRepository.findOne({ locale: 'es' });

        await localeEntryRepository.saveEntryValue(entry!, 'Tu carrito');

        expect(await revisionOf('es')).toBe(1);
    });

    it('moves when a key is removed', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        const entry = await localeEntryRepository.findOne({ locale: 'es' });

        await localeEntryRepository.removeEntry(entry!);

        expect(await revisionOf('es')).toBe(1);
    });

    it('moves once for a whole import, not once per row', async () => {
        await givenLanguage('es');

        await localeEntryRepository.importEntries(
            'es',
            FRONTEND,
            [
                { key: 'a', value: '1' },
                { key: 'b', value: '2' },
                { key: 'c', value: '3' }
            ],
            { replace: false }
        );

        expect(await revisionOf('es')).toBe(1);
    });

    /**
     * The same write sent twice (a PUT, a re-run import) must leave the revision where the first
     * one put it, or every client re-downloads a dictionary that did not change.
     */
    it('does NOT move when an edit repeats the value already stored', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        const entry = await localeEntryRepository.findOne({ locale: 'es' });

        const { revision } = await localeEntryRepository.saveEntryValue(entry!, 'Carrito');

        expect(revision).toBe(0);
        expect(await revisionOf('es')).toBe(0);
    });

    it('does NOT move when an import changes nothing, and counts nothing as updated', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });

        const { counts, revision } = await localeEntryRepository.importEntries(
            'es',
            FRONTEND,
            [{ key: 'cart.title', value: 'Carrito' }],
            { replace: true }
        );

        expect(counts).toEqual({ created: 0, updated: 0, removed: 0 });
        expect(revision).toBe(0);
        expect(await revisionOf('es')).toBe(0);
    });

    it('does NOT move on a read', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });

        await localeService.readMessages('es');
        await localeService.searchEntries('es');

        expect(await revisionOf('es')).toBe(0);
    });

    it('leaves the other languages alone', async () => {
        await givenLanguage('es');
        await givenLanguage('it');

        await localeEntryRepository.createEntry('es', FRONTEND, {
            key: 'cart.title',
            value: 'Carrito'
        });

        expect(await revisionOf('it')).toBe(0);
    });
});

describe('a save the driver runs again after a transient conflict', () => {
    afterEach(() => jest.restoreAllMocks());

    it('checks the caller tag again, and leaves the colleague text', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        const entry = await localeEntryRepository.findOne({ locale: 'es' });
        // The first run: a colleague writes outside its session, then the transaction aborts.
        jest.spyOn(localeEntryModel, 'findOneAndUpdate').mockImplementationOnce(() =>
            asStub<ReturnType<typeof localeEntryModel.findOneAndUpdate>>({
                exec: () =>
                    localeEntryModel.collection
                        .updateOne(
                            { _id: new Types.ObjectId(String(entry!._id)) },
                            { $set: { value: 'Colega' }, $inc: { editRevision: 1 } }
                        )
                        .then(() => {
                            throw new MongoServerError({
                                message: 'write conflict, transaction aborted',
                                errorLabels: ['TransientTransactionError']
                            });
                        })
            })
        );

        const save = runWithPrecondition({ id: String(entry!._id), etags: [etagOf(0, '')] }, () =>
            localeEntryRepository.saveEntryValue(entry!, 'Carro')
        );

        await expect(save).rejects.toBeInstanceOf(PreconditionFailedError);
        const values = await valuesOf('es');
        expect(values.get('cart.title')).toBe('Colega');
    });
});

describe('importEntries', () => {
    it('counts what it created and what it overwrote', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });

        const { counts } = await localeEntryRepository.importEntries(
            'es',
            FRONTEND,
            [
                { key: 'cart.title', value: 'Tu carrito' },
                { key: 'cart.empty', value: 'Vacío' }
            ],
            { replace: false }
        );

        expect(counts).toEqual({ created: 1, updated: 1, removed: 0 });
    });

    /**
     * The pair this whole feature is most likely to get backwards, asserted as a pair on purpose:
     * either assertion alone passes against an implementation that ignores the flag.
     */
    it('deletes what the body did not name, when replacing', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito', 'cart.empty': 'Vacío' });

        const { counts } = await localeEntryRepository.importEntries(
            'es',
            FRONTEND,
            [{ key: 'cart.title', value: 'Tu carrito' }],
            { replace: true }
        );

        expect(counts.removed).toBe(1);
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual(['cart.title']);
    });

    it('leaves what the body did not name, when merging', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito', 'cart.empty': 'Vacío' });

        const { counts } = await localeEntryRepository.importEntries(
            'es',
            FRONTEND,
            [{ key: 'cart.title', value: 'Tu carrito' }],
            { replace: false }
        );

        const remaining = await localeEntryRepository.listKeys('es', FRONTEND);

        expect(counts.removed).toBe(0);
        expect(remaining.toSorted()).toEqual(['cart.empty', 'cart.title']);
    });

    it('empties a language when a replace sends nothing', async () => {
        /**
         * The honest reading of "the whole set becomes what the body carries". It is also why the
         * route sits behind an admin token and an audit record rather than behind a confirmation.
         */
        await givenLanguage('es', { 'cart.title': 'Carrito' });

        const { counts } = await localeEntryRepository.importEntries('es', FRONTEND, [], {
            replace: true
        });

        expect(counts.removed).toBe(1);
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual([]);
    });

    it('touches only the language it was given', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        await givenLanguage('it', { 'cart.title': 'Carrello' });

        await localeEntryRepository.importEntries('es', FRONTEND, [], { replace: true });

        expect(await localeEntryRepository.listKeys('it', FRONTEND)).toEqual(['cart.title']);
    });

    /**
     * D17e-2: the upsert and the removal run in one transaction — a failure between them must
     * roll back the whole batch, not leave the upserted keys behind with the stale ones.
     */
    it('rolls back the upserts when the removal step fails', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito', 'cart.empty': 'Vacío' });

        jest.spyOn(localeEntryModel, 'deleteMany').mockImplementationOnce(() => {
            throw new Error('simulated failure between the upsert and the removal');
        });

        await expect(
            localeEntryRepository.importEntries(
                'es',
                FRONTEND,
                [{ key: 'cart.new', value: 'Nuevo' }],
                { replace: true }
            )
        ).rejects.toThrow('simulated failure');

        const remaining = await localeEntryRepository.listKeys('es', FRONTEND);
        expect(remaining.toSorted()).toEqual(['cart.empty', 'cart.title']);
    });
});

describe('deleting a language', () => {
    it('deletes an active language and its entries', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito', 'cart.empty': 'Vacío' });

        const result = await localeService.removeLanguage('es');

        expect(result.success).toBe(true);
        expect(result.data).toEqual({ removedEntries: 2, removedTranslations: 0 });
        expect(await localeRepository.findByTag('es')).toBeNull();
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual([]);
    });

    it('leaves another language’s strings standing', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' }, { active: false });
        await givenLanguage('it', { 'cart.title': 'Carrello' });

        await localeService.removeLanguage('es');

        expect(await localeEntryRepository.listKeys('it', FRONTEND)).toEqual(['cart.title']);
    });

    it('404s for a language that was never registered', async () => {
        const result = await localeService.removeLanguage('zz');

        expect(result.status).toBe(404);
    });

    it('cascades its translation rows too, and reports the count', async () => {
        await givenLanguage('es', {}, { active: false });
        await translationRepository.upsertEntityLocale(
            'product',
            'p1',
            'es',
            { title: 'Cama' },
            'human',
            undefined,
            undefined
        );
        await translationRepository.upsertEntityLocale(
            'product',
            'p2',
            'es',
            { title: 'Silla' },
            'human',
            undefined,
            undefined
        );

        const result = await localeService.removeLanguage('es');

        expect(result.data).toEqual({ removedEntries: 0, removedTranslations: 2 });
        expect(await translationRepository.findEntityTranslations('product', 'p1')).toEqual([]);
        expect(await translationRepository.findEntityTranslations('product', 'p2')).toEqual([]);
    });

    it('leaves another language’s translation rows standing', async () => {
        await givenLanguage('es', {}, { active: false });
        await givenLanguage('it');
        await translationRepository.upsertEntityLocale(
            'product',
            'p1',
            'es',
            { title: 'Cama' },
            'human',
            undefined,
            undefined
        );
        await translationRepository.upsertEntityLocale(
            'product',
            'p1',
            'it',
            { title: 'Cuccia' },
            'human',
            undefined,
            undefined
        );

        await localeService.removeLanguage('es');

        const remaining = await translationRepository.findEntityTranslations('product', 'p1');
        expect(remaining.map((row) => row.locale)).toEqual(['it']);
    });

    it('refuses to delete the fallback locale even when inactive', async () => {
        await givenLanguage(FALLBACK, {}, { active: false });

        const result = await localeService.removeLanguage(FALLBACK);

        expect(result.success).toBe(false);
        expect(result.status).toBe(409);
        expect(await localeRepository.findByTag(FALLBACK)).not.toBeNull();
    });
});

describe('deactivating a language', () => {
    it('refuses to deactivate the fallback locale', async () => {
        await givenLanguage(FALLBACK);

        const result = await localeService.deactivateLanguage(FALLBACK);

        expect(result.success).toBe(false);
        expect(result.status).toBe(409);
        const stored = await localeRepository.findByTag(FALLBACK);
        expect(stored?.active).toBe(true);
    });

    it('switches another language off, then back on', async () => {
        await givenLanguage('es');

        const off = await localeService.deactivateLanguage('es');
        const on = await localeService.activateLanguage('es');

        expect(off.data?.active).toBe(false);
        expect(on.data?.active).toBe(true);
    });

    it('409s on a move to the state the language is already in', async () => {
        await givenLanguage('es');
        await givenLanguage('fr', {}, { active: false });

        const alreadyOn = await localeService.activateLanguage('es');
        const alreadyOff = await localeService.deactivateLanguage('fr');

        expect([alreadyOn.status, alreadyOff.status]).toEqual([409, 409]);
    });

    it('404s for a language nobody registered', async () => {
        const activated = await localeService.activateLanguage('zz');
        const deactivated = await localeService.deactivateLanguage('zz');

        expect([activated.status, deactivated.status]).toEqual([404, 404]);
    });

    it('leaves the fallback locale updatable on every other field', async () => {
        await givenLanguage(FALLBACK);

        const result = await localeService.updateLanguage(FALLBACK, { name: 'English (US)' });

        expect(result.success).toBe(true);
        expect(result.data?.name).toBe('English (US)');
    });
});

describe('the translations collection', () => {
    /**
     * A write path is a check-then-insert (`upsertEntityLocale` is an upsert, not a raw insert),
     * so this is the database refusing what only a concurrent request could produce — the same
     * property `localeSchema`'s tag index and `localeEntrySchema`'s compound index each guard.
     */
    it('refuses a second row for the same (entityType, entityId, locale) triple', async () => {
        await translationRepository.create({
            entityType: 'product',
            entityId: 'p1',
            locale: FALLBACK,
            fields: { title: 'Bed' },
            origin: 'human'
        });

        await expect(
            translationRepository.create({
                entityType: 'product',
                entityId: 'p1',
                locale: FALLBACK,
                fields: { title: 'Bed, again' },
                origin: 'human'
            })
        ).rejects.toThrow();
    });

    it('allows the same locale for a different entity', async () => {
        await translationRepository.create({
            entityType: 'product',
            entityId: 'p1',
            locale: FALLBACK,
            fields: { title: 'Bed' },
            origin: 'human'
        });

        await expect(
            translationRepository.create({
                entityType: 'product',
                entityId: 'p2',
                locale: FALLBACK,
                fields: { title: 'Chair' },
                origin: 'human'
            })
        ).resolves.toBeDefined();
    });
});

describe('removeEntityTranslations', () => {
    /**
     * `entityType: 'widget'` on purpose — no `widget` module exists. `removeEntityTranslations`
     * is the kernel translation port's `removeAll`, called by ANY module's hard delete or
     * erasure (notes' delete and `erase`); this
     * collection's own cascade guarantee holds for a caller this module has never heard of,
     * which a real note would not prove.
     */
    it('removes every locale row for the entity, and reports how many', async () => {
        await translationRepository.upsertEntityLocale(
            'widget',
            'w1',
            FALLBACK,
            { title: 'Gadget' },
            'human',
            undefined,
            undefined
        );
        await translationRepository.upsertEntityLocale(
            'widget',
            'w1',
            'it',
            { title: 'Gadgetto' },
            'human',
            undefined,
            'digest'
        );

        const removed = await translationRepository.removeEntityTranslations('widget', ['w1']);

        expect(removed).toBe(2);
        expect(await translationRepository.findEntityTranslations('widget', 'w1')).toEqual([]);
    });

    it('leaves another entity’s rows standing', async () => {
        await translationRepository.upsertEntityLocale(
            'widget',
            'w1',
            'it',
            { title: 'Doomed' },
            'human',
            undefined,
            undefined
        );
        await translationRepository.upsertEntityLocale(
            'widget',
            'w2',
            'it',
            { title: 'Survivor' },
            'human',
            undefined,
            undefined
        );

        await translationRepository.removeEntityTranslations('widget', ['w1']);

        expect(await translationRepository.findEntityTranslations('widget', 'w2')).toHaveLength(1);
    });

    it('reports zero for an entity with no rows', async () => {
        await expect(
            translationRepository.removeEntityTranslations('widget', ['none'])
        ).resolves.toBe(0);
    });

    it('removes the rows of several entities in one call', async () => {
        for (const id of ['w1', 'w2', 'w3'])
            await translationRepository.upsertEntityLocale(
                'widget',
                id,
                'it',
                { title: id },
                'human',
                undefined,
                undefined
            );

        const removed = await translationRepository.removeEntityTranslations('widget', [
            'w1',
            'w2'
        ]);

        expect(removed).toBe(2);
        expect(await translationRepository.findEntityTranslations('widget', 'w3')).toHaveLength(1);
    });

    it('removes nothing for an empty list', async () => {
        await translationRepository.upsertEntityLocale(
            'widget',
            'w1',
            'it',
            { title: 'Kept' },
            'human',
            undefined,
            undefined
        );

        await expect(translationRepository.removeEntityTranslations('widget', [])).resolves.toBe(0);

        expect(await translationRepository.findEntityTranslations('widget', 'w1')).toHaveLength(1);
    });
});

describe('readMessages', () => {
    it('builds the tree a client downloads, and states the revision it belongs to', async () => {
        await givenLanguage('es', {
            'products.list.title': 'Catálogo',
            'products.list.empty': 'Sin resultados'
        });

        const result = await localeService.readMessages('es');

        expect(result.data).toEqual({
            locale: 'es',
            revision: 0,
            messages: { products: { list: { title: 'Catálogo', empty: 'Sin resultados' } } }
        });
    });

    /**
     * An inactive language answers exactly as an unknown one. A 403, or a 200 with nothing in it,
     * would both tell an anonymous caller that the language exists — which is the one thing a
     * draft translation is being kept from doing.
     */
    it('404s for an inactive language, indistinguishably from an unknown one', async () => {
        await givenLanguage('fr', { 'cart.title': 'Panier' }, { active: false });

        const hidden = await localeService.readMessages('fr');
        const unknown = await localeService.readMessages('zz');

        expect(hidden.status).toBe(404);
        expect(unknown.status).toBe(404);
    });
});

describe('createEntry', () => {
    it('refuses a key the language already has', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });

        const result = await localeService.createEntry('es', FRONTEND, {
            key: 'cart.title',
            value: 'Otro'
        });

        expect(result.status).toBe(409);
    });

    it('refuses a key that collides with one already stored', async () => {
        await givenLanguage('es', { 'products.list.title': 'Catálogo' });

        const result = await localeService.createEntry('es', FRONTEND, {
            key: 'products.list',
            value: 'Lista'
        });

        expect(result.status).toBe(409);
    });

    it('refuses an unusable key with a 422 rather than a 409', async () => {
        /**
         * A different answer on purpose: a collision is a statement about what is already there,
         * an unsafe key is a statement about the key itself, and a client can only fix one of them
         * by looking at the other rows.
         */
        await givenLanguage('es');

        const result = await localeService.createEntry('es', FRONTEND, {
            key: '__proto__.title',
            value: 'x'
        });

        expect(result.status).toBe(422);
    });

    it('accepts a key that merely shares a prefix without being an ancestor', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });

        const result = await localeService.createEntry('es', FRONTEND, {
            key: 'cart.titlebar',
            value: 'Barra'
        });

        expect(result.success).toBe(true);
    });
});

describe('importEntries, through the service', () => {
    it('refuses a batch that collides with itself, before writing any of it', async () => {
        await givenLanguage('es');

        const result = await localeService.importEntries(
            'es',
            FRONTEND,
            { 'products.list': 'Lista', 'products.list.title': 'Catálogo' },
            'merge'
        );

        expect(result.status).toBe(409);
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual([]);
    });

    it('refuses a merge that would collide with a key it is leaving standing', async () => {
        await givenLanguage('es', { 'products.list.title': 'Catálogo' });

        const result = await localeService.importEntries(
            'es',
            FRONTEND,
            { 'products.list': 'Lista' },
            'merge'
        );

        expect(result.status).toBe(409);
    });

    /**
     * The same batch is fine as a REPLACE, and that is not an inconsistency: a replace deletes
     * `products.list.title` on its way in, so there is nothing left for `products.list` to collide
     * with. Checking a batch against rows it is about to delete would refuse imports that are
     * perfectly consistent with themselves.
     */
    it('accepts as a replace what it refused as a merge, because the collision is deleted', async () => {
        await givenLanguage('es', { 'products.list.title': 'Catálogo' });

        const result = await localeService.importEntries(
            'es',
            FRONTEND,
            { 'products.list': 'Lista' },
            'replace'
        );

        expect(result.success).toBe(true);
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual(['products.list']);
    });

    it('refuses two keys that are the same once trimmed', async () => {
        await givenLanguage('es');

        const result = await localeService.importEntries(
            'es',
            FRONTEND,
            { 'cart.title': 'Carrito', ' cart.title': 'Tu carrito' },
            'merge'
        );

        expect(result.status).toBe(409);
    });

    it.each([
        ['empty once trimmed', '   '],
        ['longer than 200 characters', 'k'.repeat(201)]
    ])('refuses a key that is %s, even when its value is null', async (_label, key) => {
        await givenLanguage('es');

        const result = await localeService.importEntries('es', FRONTEND, { [key]: null }, 'merge');

        expect(result.status).toBe(422);
    });

    it('treats an empty merge as a no-op that leaves every entry', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });

        const result = await localeService.importEntries('es', FRONTEND, {}, 'merge');

        expect(result.status).toBe(200);
        expect(result.data).toMatchObject({ created: 0, updated: 0, removed: 0 });
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual(['cart.title']);
    });

    it('deletes the keys a merge sets to null and keeps the rest', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito', 'cart.empty': 'Vacío' });

        const result = await localeService.importEntries(
            'es',
            FRONTEND,
            { 'cart.empty': null },
            'merge'
        );

        expect(result.data).toMatchObject({ created: 0, updated: 0, removed: 1 });
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual(['cart.title']);
    });

    it('treats a null for a key that is not stored as a no-op that leaves the revision alone', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });

        const result = await localeService.importEntries(
            'es',
            FRONTEND,
            { 'cart.gone': null },
            'merge'
        );

        expect(result.data).toEqual({ created: 0, updated: 0, removed: 0, revision: 0 });
    });

    it('lets a merge delete a key and write one that would have collided with it', async () => {
        await givenLanguage('es', { 'products.list.title': 'Catálogo' });

        const result = await localeService.importEntries(
            'es',
            FRONTEND,
            { 'products.list.title': null, 'products.list': 'Lista' },
            'merge'
        );

        expect(result.success).toBe(true);
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual(['products.list']);
    });

    it('reports the revision the import produced, so a client need not re-read the manifest', async () => {
        await givenLanguage('es');

        const result = await localeService.importEntries(
            'es',
            FRONTEND,
            { 'cart.title': 'Carrito' },
            'merge'
        );

        expect(result.data).toEqual({ created: 1, updated: 0, removed: 0, revision: 1 });
    });
});

describe('searchEntries', () => {
    it('returns only the language asked for', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        await givenLanguage('it', { 'cart.title': 'Carrello' });

        const result = await localeService.searchEntries('es');

        expect(result.data?.items).toHaveLength(1);
        expect(result.data?.items[0]?.value).toBe('Carrito');
    });

    it('searches keys and values together, which is one search box to a translator', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito', 'products.list.title': 'Catálogo' });

        const byValue = await localeService.searchEntries('es', { text: 'Catálogo' });
        const byKey = await localeService.searchEntries('es', { text: 'cart.' });

        expect(byValue.data?.items.map(({ key }) => key)).toEqual(['products.list.title']);
        expect(byKey.data?.items.map(({ key }) => key)).toEqual(['cart.title']);
    });

    it('orders by key, which is how an alphabetical list is read', async () => {
        await givenLanguage('es', { 'b.key': '2', 'a.key': '1', 'c.key': '3' });

        const result = await localeService.searchEntries('es');

        expect(result.data?.items.map(({ key }) => key)).toEqual(['a.key', 'b.key', 'c.key']);
    });

    /**
     * The same key lives once per app, so `key` alone ties. The order is key, then app, and a page
     * boundary inside a tie neither repeats nor skips a row.
     */
    it('breaks a key shared by two apps by app, across a page boundary', async () => {
        await givenLanguage('es');
        for (const key of ['a.key', 'b.key', 'c.key']) {
            await givenEntry('es', FRONTEND, key, 'fe');
            await givenEntry('es', BACKEND, key, 'be');
        }

        const pages = await Promise.all(
            [1, 2, 3].map((page) => localeService.searchEntries('es', { page, pageSize: 2 }))
        );
        const rows = pages.flatMap((result) =>
            (result.data?.items ?? []).map(({ key, app }) => `${key}@${app}`)
        );

        expect(rows).toEqual([
            `a.key@${BACKEND}`,
            `a.key@${FRONTEND}`,
            `b.key@${BACKEND}`,
            `b.key@${FRONTEND}`,
            `c.key@${BACKEND}`,
            `c.key@${FRONTEND}`
        ]);
    });

    it('404s for a language that does not exist', async () => {
        const result = await localeService.searchEntries('zz');

        expect(result.status).toBe(404);
    });
});

describe('updateEntry and removeEntry', () => {
    it('refuses to reach a row through another language’s path', async () => {
        /**
         * Two routes addressing one row is the shape this API uses everywhere; the path segment
         * being decorative is not. Without the check, `PUT /locales/it/entries/<spanish row>`
         * would silently edit Spanish.
         */
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        await givenLanguage('it');
        const entry = await localeEntryRepository.findOne({ locale: 'es' });

        const updated = await localeService.updateEntry('it', FRONTEND, String(entry!._id), {
            value: 'Carrello'
        });
        const deleted = await localeService.removeEntry('it', FRONTEND, String(entry!._id));

        expect(updated.status).toBe(404);
        expect(deleted.status).toBe(404);
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual(['cart.title']);
    });

    it('edits the value and leaves the key alone', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        const entry = await localeEntryRepository.findOne({ locale: 'es' });

        const result = await localeService.updateEntry('es', FRONTEND, String(entry!._id), {
            value: 'Tu carrito'
        });

        expect(result.data?.value).toBe('Tu carrito');
        expect(result.data?.key).toBe('cart.title');
    });

    it('refuses to reach a row through another app’s path', async () => {
        /**
         * The app in the URI is part of the row's address, like the language: a known app that
         * does not own the row is a 404, never an edit of another keyspace.
         */
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        const entry = await localeEntryRepository.findOne({ locale: 'es' });

        const updated = await localeService.updateEntry('es', BACKEND, String(entry!._id), {
            value: 'Tu carrito'
        });
        const deleted = await localeService.removeEntry('es', BACKEND, String(entry!._id));

        expect(updated.status).toBe(404);
        expect(deleted.status).toBe(404);
        expect(await localeEntryRepository.listKeys('es', FRONTEND)).toEqual(['cart.title']);
    });

    it('refuses an app the deployment does not configure with a 422', async () => {
        await givenLanguage('es', { 'cart.title': 'Carrito' });
        const entry = await localeEntryRepository.findOne({ locale: 'es' });

        const updated = await localeService.updateEntry('es', 'nope', String(entry!._id), {
            value: 'x'
        });
        const deleted = await localeService.removeEntry('es', 'nope', String(entry!._id));
        const listed = await localeService.searchEntries('es', { app: 'nope' });

        expect([updated.status, deleted.status, listed.status]).toEqual([422, 422, 422]);
    });
});

describe('createLanguage and updateLanguage', () => {
    it('stores a tag canonical, so one language cannot become two rows', async () => {
        const result = await localeService.createLanguage({
            tag: 'PT-BR',
            name: 'Portuguese (Brazil)',
            nativeName: 'Português (Brasil)'
        });

        expect(result.data?.tag).toBe('pt-BR');
        expect(await localeRepository.findByTag('pt-br')).not.toBeNull();
    });

    it('refuses a tag that already exists', async () => {
        await givenLanguage('es');

        const result = await localeService.createLanguage({
            tag: 'es',
            name: 'Spanish',
            nativeName: 'Español'
        });

        expect(result.status).toBe(409);
    });

    it('leaves alone every field an update does not mention', async () => {
        await givenLanguage('es');

        const result = await localeService.updateLanguage('es', { direction: 'rtl' });

        expect(result.data?.direction).toBe('rtl');
        expect(result.data?.active).toBe(true);
        expect(result.data?.name).toBe('es');
        expect(result.data?.nativeName).toBe('es');
    });
});

describe('countEntriesByLocale', () => {
    it('counts every language in one query, for the manifest', async () => {
        await givenLanguage('es', { a: '1', b: '2' });
        await givenLanguage('it', { a: '1' });

        const counts = await localeEntryRepository.countEntriesByLocale();

        expect([...counts].toSorted()).toEqual([
            ['es', 2],
            ['it', 1]
        ]);
    });
});

describe('list', () => {
    it('is not truncated by the shared list default, which would silently cap a manifest', async () => {
        /**
         * `findAll` defaults to ten rows. A deployment that grew past ten languages would have lost
         * the rest from its manifest with nothing to indicate it.
         */
        for (let index = 0; index < 12; index++)
            await givenLanguage(`l${index}`.padEnd(2, 'x').slice(0, 2) + String(index));

        expect(await localeRepository.list(localeService.callerScope())).toHaveLength(12);
    });

    it('omits the inactive ones under the public scope, which keeps a draft out of the manifest', async () => {
        await givenLanguage('es');
        await givenLanguage('fr', {}, { active: false });

        const active = await localeRepository.list(localeService.callerScope());

        expect(active.map(({ tag }: LocaleDocument) => tag)).toEqual(['es']);
    });

    it('returns the inactive ones too when no scope narrows it — the admin read', async () => {
        await givenLanguage('es');
        await givenLanguage('fr', {}, { active: false });

        const all = await localeRepository.list();

        expect(all.map(({ tag }: LocaleDocument) => tag)).toEqual(['es', 'fr']);
    });
});

/**
 * The provider `@infrastructure/i18n` rebuilds its overlay from. Driven against the database
 * because the property that matters is the SPLIT: the same key exists on both sides, and a query
 * that forgot the app would hand the API's overlay the frontend's words.
 */
describe('readApiOverrides', () => {
    it('returns only the API’s half, nested', async () => {
        await givenLanguage('es');
        await givenEntry('es', BACKEND, 'generic.error-internal-server-error', 'Fallo interno');
        await givenEntry('es', FRONTEND, 'cart.title', 'Tu carrito');

        expect(await localeService.readApiOverrides()).toEqual({
            es: { generic: { ['error-internal-server-error']: 'Fallo interno' } }
        });
    });

    /**
     * The sharpest case the app column exists for: one key, two dictionaries, two different
     * strings. Without the split one would answer for both.
     */
    it('keeps the two sides apart when they share a key', async () => {
        await givenLanguage('es');
        await givenEntry('es', BACKEND, 'generic.title', 'del backend');
        await givenEntry('es', FRONTEND, 'generic.title', 'del frontend');

        expect(await localeService.readApiOverrides()).toEqual({
            es: { generic: { title: 'del backend' } }
        });
    });

    it('groups by language', async () => {
        await givenLanguage('es');
        await givenLanguage('it');
        await givenEntry('es', BACKEND, 'generic.error-internal-server-error', 'Fallo interno');
        await givenEntry('it', BACKEND, 'generic.error-internal-server-error', 'Errore interno');

        expect(await localeService.readApiOverrides()).toEqual({
            es: { generic: { ['error-internal-server-error']: 'Fallo interno' } },
            it: { generic: { ['error-internal-server-error']: 'Errore interno' } }
        });
    });

    /**
     * `active` hides a language from the PUBLIC — the manifest and the downloadable dictionary.
     * An override is neither, and deactivating a language mid-translation must not silently
     * revert backend copy that was already approved for it.
     */
    it('includes an inactive language', async () => {
        await givenLanguage('fr', {}, { active: false });
        await givenEntry('fr', BACKEND, 'generic.error-internal-server-error', 'Erreur interne');

        expect(await localeService.readApiOverrides()).toEqual({
            fr: { generic: { ['error-internal-server-error']: 'Erreur interne' } }
        });
    });

    it('returns nothing when only the client’s half has rows', async () => {
        await givenLanguage('es', { 'cart.title': 'Tu carrito' });

        expect(await localeService.readApiOverrides()).toEqual({});
    });

    /**
     * A key that is both a string and a group cannot form a tree, and the builder throws. One
     * malformed language must not take the whole overlay down with it — every other language's
     * overrides still have to be applied.
     */
    it('skips a language whose keys cannot form a tree, and keeps the others', async () => {
        await givenLanguage('es');
        await givenLanguage('it');
        await givenEntry('es', BACKEND, 'generic', 'a string');
        await givenEntry('es', BACKEND, 'generic.error-internal-server-error', 'and a group');
        await givenEntry('it', BACKEND, 'generic.error-internal-server-error', 'Errore interno');

        expect(await localeService.readApiOverrides()).toEqual({
            it: { generic: { ['error-internal-server-error']: 'Errore interno' } }
        });
    });
});
