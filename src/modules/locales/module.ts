/**
 * @module
 * Languages: which ones this deployment speaks, and the dictionaries a client downloads. Two
 * tiers that never merge — deployed files loaded into i18next at boot, and runtime overrides this
 * module owns, one row per (language, app, key) — and neither is ever awaited on the request
 * path, so a database outage costs only a stale overlay. `./index.ts` publishes `localeService`
 * and the model types, but nothing outside this module imports them: everything else reaches
 * i18n through `@infrastructure/i18n` — the one exception is the `app` tier, which alone may see
 * which modules exist, handing this file the `translatables` lookup it cannot collect itself.
 *
 * @see docs/modules/locales.md#its-neighbourhood
 */

import path from 'node:path';
import {
    type AppModule,
    resolveLanguageNeutralReads,
    resolveTranslatables
} from '@kernel/registry';
import { registerLocaleOverrideProvider } from '@infrastructure/i18n';
import { setLanguageNeutralReads } from '@infrastructure/http/middlewares/locale';
import { registerTranslationPort } from '@kernel/translation';
import { hasAnonymousReadScope } from '@kernel/access/query';
import { router } from './routes';
import { localeService } from './services';
import { translationRepository } from './repository';
import { planForPort, writeForPort } from './services/translations';
import { localesConfig } from './config';

/**
 * Everything this module installs once every enabled module is known: the two kernel ports it
 * owns, plus its own `translatables` lookup and the language-neutral reads `attachLocale` needs —
 * built here, by this module, rather than by the app tier collecting them and handing them in.
 *
 * Ports are registered HERE rather than at import time, so importing this file (a type, a test)
 * does not install them — only a module `registerModules` actually runs `onRegistered` for does.
 *
 * @param modules - every enabled module, this module's own included
 */
const onRegistered = (modules: readonly AppModule[]): void => {
    /**
     * The backend app's share of this module's collection, plus which registered languages are
     * switched on or off, handed to `@infrastructure/i18n` so an override typed into the admin
     * screens reaches `t()` and the language the request is negotiated in is one the deployment serves.
     * Touches no database: `readLocaleOverlay` only runs on the refresh.
     */
    registerLocaleOverrideProvider(() => localeService.readLocaleOverlay());

    /**
     * This module's implementation of the translation port — `resolve` is what a read-path
     * decorator batches a page against, `removeAll` is what an owner's hard delete or erasure calls
     * to take its translations with it in the same operation, `search` is what a free-text search unions
     * with an entity's own (fallback-language) match, `plan`/`write` are what a caller with its
     * own entity to write (`productService.create`/`updateById`) validates and applies the
     * translations half of its request through, and `readAll` is what that same caller's admin
     * read populates its language tabs from.
     */
    registerTranslationPort({
        resolve: translationRepository.resolveEntityFields,
        removeAll: translationRepository.removeEntityTranslations,
        search: translationRepository.findEntityIdsByFieldMatch,
        plan: planForPort,
        write: writeForPort,
        readAll: (entityType, entityId) =>
            translationRepository
                .findEntityTranslations(entityType, entityId)
                .then((rows) => new Map(rows.map((row) => [row.locale, row.fields]))),
        // The draft dictionary's own predicate: who sees a draft's strings sees its translated text.
        canPreviewDrafts: (caller) => !hasAnonymousReadScope(localeService.callerScope, caller),
        readServed: (entityType, entityId) =>
            translationRepository
                .findServedEntityTranslations(entityType, entityId)
                .then((rows) => new Map(rows.map((row) => [row.locale, row.fields])))
    });

    localeService.setTranslatables(resolveTranslatables(modules));

    // `attachLocale` runs before routing, so it needs the list of reads that carry no language.
    setLanguageNeutralReads(resolveLanguageNeutralReads(modules));
};

/** This module's manifest entry: routes and its own locales. */
export default {
    name: 'locales',
    mounts: [{ basePath: '/locales', routes: router }],
    languageNeutralReads: [
        '/locales',
        '/locales/apps',
        '/locales/{locale}',
        '/locales/{locale}/messages',
        '/locales/{locale}/dictionary'
    ],
    config: [localesConfig.slice],
    onRegistered,
    /**
     * Its own copy, for its own error messages: without it, the module that owns the translation
     * feature is the one place in the repo where a 409 on a key collision reaches admins in
     * English regardless of what they asked for.
     */
    locales: path.join(__dirname, 'locales'),
    /**
     * `translatedBy` is staff attribution on a `update:Translation` action — the caller's own
     * user id, a pointer rather than a copy of anything (`services/translations.ts` sets it from
     * `context?.caller.id`). Not an end-customer's own data either way. A note's served titles
     * reach its owner's export through `notes`, without this pointer. The pointer is forgotten
     * when that account is erased; `collect` resolves nothing, so the section appears in no export.
     */
    personalData: [
        {
            section: 'translationAttribution',
            collect: () => Promise.resolve(undefined),
            erase: ({ userId }, session) => translationRepository.forgetTranslator(userId, session)
        }
    ]
} satisfies AppModule;
