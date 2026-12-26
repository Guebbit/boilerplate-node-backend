/**
 * Where the dictionaries come from: discovery, the per-module merge, and the shape `i18next.init()`
 * is handed.
 *
 * The caching case is the one that matters most and is easiest to lose: the list is what init
 * registered its resources FROM, so a per-call re-read would let negotiation offer a language the
 * instance cannot resolve.
 */
import {
    listSupportedLocales,
    loadLocaleResources,
    localeCandidatesFor,
    readLocaleDictionary,
    resetSupportedLocales
} from '@infrastructure/i18n';
import enTranslation from '../../../../shared/locales/en.json';
import enNotes from '@modules/notes/locales/en.json';
import itTranslation from '../../../../shared/locales/it.json';
import itNotes from '@modules/notes/locales/it.json';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setEnvironment } from '@tests/environment';

describe('locale discovery', () => {
    it('lists every dictionary in shared/locales', () => {
        expect(listSupportedLocales()).toEqual(expect.arrayContaining(['en', 'it']));
    });

    it('honours NODE_SUPPORTED_LOCALES when set', () => {
        setEnvironment({ NODE_SUPPORTED_LOCALES: 'en, it ,' });
        resetSupportedLocales();

        try {
            expect(listSupportedLocales()).toEqual(['en', 'it']);
        } finally {
            resetSupportedLocales();
        }
    });

    /**
     * The list is what `i18next.init()` registered its resources from, so re-reading the
     * directory per call would let the API claim wording it has no resource for. Cached, the
     * deployed files and what i18next holds cannot drift. A registered language with no file is a
     * separate matter: it is served, with the fallback's wording (`served.test.ts`).
     */
    it('is cached, so it cannot drift from the resources i18next registered', () => {
        const first = listSupportedLocales();

        setEnvironment({ NODE_SUPPORTED_LOCALES: 'kl' });
        expect(listSupportedLocales()).toEqual(first);
    });

    it('reads a dictionary off disk, merged with every registered module', () => {
        const italian = readLocaleDictionary('it');

        // The shared half is carried through verbatim...
        expect(italian).toMatchObject(itTranslation);
        /**
         * ...and the modules layer their own namespaces on top. `notes` is asserted rather than
         * just "something was added", so a merge that silently dropped a contribution fails.
         */
        expect(italian.notes).toMatchObject(itNotes.notes);
    });

    // `../../package` would be this repository's own `package.json`: `.json` is always added.
    it.each(['../../package', 'xx'])(
        'opens nothing for %s, which names none of our files',
        (tag) => {
            expect(() => readLocaleDictionary(tag)).toThrow(/No dictionary file/);
        }
    );

    it('shapes every dictionary for i18next.init', () => {
        expect(loadLocaleResources()).toMatchObject({
            en: { translation: enTranslation },
            it: { translation: itTranslation }
        });
    });

    /**
     * The shared file is resolved from the module's own location rather than from `process.cwd()`,
     * so a jest worker, a one-off script and `src/main.ts` all read the same directory.
     */
    it('finds the shared dictionaries whatever the working directory is', () => {
        const originalCwd = process.cwd();
        process.chdir('/');

        try {
            expect(readLocaleDictionary('en')).toMatchObject(enTranslation);
        } finally {
            process.chdir(originalCwd);
        }
    });

    it('carries the shared keys a module did not contribute to', () => {
        expect(readLocaleDictionary('en').notes).toMatchObject(enNotes.notes);
    });
});

describe('the merged dictionary cache', () => {
    it('answers equal but not identical objects, so no caller shares a tree', () => {
        const first = readLocaleDictionary('en');
        const second = readLocaleDictionary('en');

        expect(second).toEqual(first);
        expect(second).not.toBe(first);
    });

    it('does not leak a mutation of one result into the next read', () => {
        const mutated = readLocaleDictionary('en');
        mutated.injectedByATest = 'x';

        expect(readLocaleDictionary('en')).not.toHaveProperty('injectedByATest');
    });

    it('picks up a new set of directories when they are registered again', () =>
        // A fresh copy of the module: the shared one holds the directories the app registered.
        jest.isolateModulesAsync(async () => {
            const catalog = await import('@infrastructure/i18n/catalog');
            const directory = mkdtempSync(path.join(os.tmpdir(), 'catalog-'));
            mkdirSync(directory, { recursive: true });
            writeFileSync(path.join(directory, 'en.json'), '{"addedLater":{"key":"value"}}');

            try {
                expect(catalog.readLocaleDictionary('en')).not.toHaveProperty('addedLater');

                catalog.registerLocaleDirectories([directory]);

                expect(catalog.readLocaleDictionary('en')).toMatchObject({
                    addedLater: { key: 'value' }
                });
            } finally {
                rmSync(directory, { recursive: true, force: true });
            }
        }));

    it('finds a mis-cased dictionary file by its canonical tag', () =>
        jest.isolateModulesAsync(async () => {
            const catalog = await import('@infrastructure/i18n/catalog');
            const directory = mkdtempSync(path.join(os.tmpdir(), 'catalog-'));
            // `EN.json` names the language `en`: it must be read, not silently missing.
            writeFileSync(path.join(directory, 'EN.json'), '{"miscased":{"key":"value"}}');

            try {
                catalog.registerLocaleDirectories([directory]);

                expect(catalog.readLocaleDictionary('en')).toMatchObject({
                    miscased: { key: 'value' }
                });
            } finally {
                rmSync(directory, { recursive: true, force: true });
            }
        }));

    it('refuses two files that name one language', () =>
        jest.isolateModulesAsync(async () => {
            const catalog = await import('@infrastructure/i18n/catalog');
            const directory = mkdtempSync(path.join(os.tmpdir(), 'catalog-'));
            writeFileSync(path.join(directory, 'en.json'), '{}');
            writeFileSync(path.join(directory, 'EN.json'), '{}');

            try {
                catalog.registerLocaleDirectories([directory]);

                expect(() => catalog.readLocaleDictionary('en')).toThrow(/same language \(en\)/);
            } finally {
                rmSync(directory, { recursive: true, force: true });
            }
        }));
});

describe('localeCandidatesFor', () => {
    beforeEach(() => {
        setEnvironment({ NODE_FALLBACK_LOCALE: 'en' });
    });

    it('builds the exact, base and fallback chain for a region-tagged locale', () => {
        expect(localeCandidatesFor('it-CH')).toEqual(['it-CH', 'it', 'en']);
    });

    it('does not repeat a base tag requested directly', () => {
        expect(localeCandidatesFor('it')).toEqual(['it', 'en']);
    });

    it('does not repeat the fallback when it is itself requested', () => {
        expect(localeCandidatesFor('en')).toEqual(['en']);
    });

    it('builds the chain from the canonical spelling of a tag', () => {
        expect(localeCandidatesFor('IT-ch')).toEqual(['it-CH', 'it', 'en']);
    });

    it('does not repeat a region-tagged fallback locale', () => {
        setEnvironment({ NODE_FALLBACK_LOCALE: 'pt-BR' });

        expect(localeCandidatesFor('pt-BR')).toEqual(['pt-BR', 'pt']);
    });
});
