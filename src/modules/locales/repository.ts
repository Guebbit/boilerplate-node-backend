/**
 * @module
 * The two collections' queries, and the one invariant that could not be left to a caller: every
 * write to `localeentries` goes through a function below that also bumps `revision`, so no
 * service call can change an entry without moving the number a client uses to know when to
 * re-download. The rows and the bump share one transaction: the number is also the `If-Match`
 * fence of an import, so a row written before its bump would let a stale import slip past it.
 */

import type { ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import {
    localeModel,
    localeEntryModel,
    translationModel,
    applyLocaleTransform,
    applyLocaleEntryTransform,
    applyTranslationTransform,
    normalizeTag
} from './model';
import type { LocaleDocument, LocaleEntryDocument, TranslationDocument } from './model';
import {
    fencedSave,
    preconditionFilter,
    PreconditionFailedError,
    rearmPrecondition
} from '@infrastructure/persistence/versioning';
import { createRepository, type Repository } from '@infrastructure/persistence/create-repository';
import { setAndUnset } from '@infrastructure/persistence/changes';
import { EDIT_REVISION } from '@infrastructure/persistence/revision-plugin';
import type {
    Language,
    LocaleEntry,
    LocaleApp,
    Translation,
    TranslationFields,
    TranslationOrigin
} from '@types';
import { frontendAppIds } from './apps';
import { withTransaction } from '@infrastructure/runtime/database';
import { canonicalLocale, getFallbackLocale } from '@infrastructure/i18n';

/** One key and its translation, as a write supplies them. */
export interface EntryInput {
    key: string;
    value: string;
}

/** One key of a bulk import: a value to write, or `null` to delete the key. */
export interface EntryChange {
    key: string;
    value: string | null;
}

/** What a bulk import did. */
export interface ImportCounts {
    created: number;
    updated: number;
    removed: number;
}

/** Base CRUD/search repository over the languages collection. */
const localeBase = createRepository<LocaleDocument, Language>(localeModel, {
    transform: applyLocaleTransform,
    searchable: {
        exact: { tag: 'tag' },
        booleans: { active: 'active' }
    }
});

/** Base CRUD/search repository over the entries collection. */
const entryBase = createRepository<LocaleEntryDocument, LocaleEntry>(localeEntryModel, {
    transform: applyLocaleEntryTransform,
    searchable: {
        /**
         * One filter, and it searches both columns. A translator looking for "Catálogo" and a
         * developer looking for `products.list` are the same search box, and splitting them into
         * `key=` and `value=` would only make the caller guess which one they are doing.
         */
        text: ['key', 'value'],
        // Which app to list. Absent means every app, which is what an admin screen opens on.
        exact: { app: 'app' }
    }
});

/** One language by its tag — the lookup every route in this module starts with. */
const findByTag = (tag: string): Promise<LocaleDocument | null> =>
    localeBase.findOne({ tag: normalizeTag(tag) });

/**
 * The tags of the languages switched off. What the public manifest needs besides its scoped rows:
 * a language with a deployed dictionary file has no row of its own to filter out, so the switched-off
 * flag on its row is the only way to know the visitor must not be offered it.
 */
const listInactiveTags = (): Promise<string[]> =>
    localeModel.distinct('tag', { active: false }).exec();

/**
 * The tags of the languages switched on. With {@link listInactiveTags}, what the API's served
 * list is built from: a registered language with no deployed file is served exactly when it is on.
 */
const listActiveTags = (): Promise<string[]> =>
    localeModel.distinct('tag', { active: true }).exec();

/**
 * The languages this deployment offers, unpaginated and sorted by tag.
 *
 * Unpaginated on purpose: a deployment's languages are a handful of rows by construction, and
 * `findAll`'s default limit of ten would silently truncate a manifest that grew past it.
 *
 * @param scope - the caller's filter fragment, or `undefined` to read every row
 */
const list = (scope?: Record<string, unknown>): Promise<LocaleDocument[]> =>
    localeModel
        .find({ ...scope })
        .sort({ tag: 1 })
        .lean<LocaleDocument[]>()
        .exec();

/**
 * How many DOWNLOADABLE entries each language has, in one query rather than one per language.
 *
 * Frontend apps' rows only: this feeds the manifest's `entryCount`, and counting the API's own
 * overrides would advertise a language as having strings a client cannot actually download.
 */
const countEntriesByLocale = (): Promise<Map<string, number>> =>
    localeEntryModel
        .aggregate<{
            _id: string;
            count: number;
        }>([
            { $match: { app: { $in: frontendAppIds() } } },
            { $group: { _id: '$locale', count: { $sum: 1 } } }
        ])
        .exec()
        .then((rows) => new Map(rows.map(({ _id, count }) => [_id, count])));

/**
 * Every row for one language and one app, sorted by key so a build is byte-stable.
 *
 * Narrowed here rather than filtered by the caller: apps share key names, so a build that
 * received every app would nest the API's `generic` over a client's and hand a frontend strings
 * it never authored. `(locale, app)` is a prefix of the unique index, so this stays one lookup.
 */
const listEntries = (locale: string, app: LocaleApp): Promise<LocaleEntryDocument[]> =>
    localeEntryModel.find({ locale, app }).sort({ key: 1 }).lean<LocaleEntryDocument[]>().exec();

/**
 * Every row of one app, across every language, for the override overlay.
 *
 * One query rather than one per language: the backend app's share of this collection is a
 * handful of rows by construction. Sorted by `(locale, key)` so a rebuilt overlay is
 * byte-identical to the last one when nothing changed.
 */
const listEntriesByApp = (app: LocaleApp): Promise<LocaleEntryDocument[]> =>
    localeEntryModel.find({ app }).sort({ locale: 1, key: 1 }).lean<LocaleEntryDocument[]>().exec();

/**
 * Just the keys of one language.
 *
 * Its own query rather than a `listEntries().map()`: the collision check runs on every single
 * write, and it has no use for the values — which are the whole weight of the collection.
 */
const listKeys = (locale: string, app: LocaleApp): Promise<string[]> =>
    localeEntryModel
        .find({ locale, app })
        .select({ key: 1, _id: 0 })
        .lean<{ key: string }[]>()
        .exec()
        .then((rows) => rows.map(({ key }) => key));

/**
 * Move a language's revision on, and hand back the new value.
 *
 * `$inc` rather than read-modify-write: two imports finishing at once must produce two bumps, and
 * a read-modify-write would lose one — which is precisely the state that leaves a client believing
 * it is current when it is not.
 *
 * @param tag - the language
 * @param session - the transaction the entry write runs in; omitted, the bump stands alone
 */
const bumpRevision = (tag: string, session?: ClientSession): Promise<number> =>
    localeModel
        .findOneAndUpdate(
            { tag },
            { $inc: { revision: 1 } },
            /**
             * `timestamps: false`: a dictionary write is not an edit of the language, so it must
             * not move the edit counter an open name-edit form's `If-Match` compares with.
             */
            { returnDocument: 'after', timestamps: false, session }
        )
        .exec()
        .then((updated) => updated?.revision ?? 0);

/**
 * Refuses (412) when the open `If-Match` no longer names the language's `revision`. A read inside
 * the import's transaction, so the snapshot it checks is the one the import writes against, and a
 * bump that lands afterwards conflicts with the import's own bump and re-runs the whole attempt.
 * Without a precondition there is nothing to check and no query is made.
 *
 * @param tag - the language, normalized: the key the controller opened the precondition under
 * @param session - the import's transaction
 * @throws {PreconditionFailedError} when no language row carries one of the tag's revisions
 */
const fenceRevision = (tag: string, session: ClientSession): Promise<void> => {
    const fence = preconditionFilter(tag, 'revision');
    if (Object.keys(fence).length === 0) return Promise.resolve();

    return localeModel
        .exists({ tag, ...fence })
        .session(session)
        .exec()
        .then((found) => {
            if (!found) throw new PreconditionFailedError();
        });
};

/**
 * Every key of one language, with the value it holds — what an import diffs against, so a key
 * re-sent with its current value is neither written nor counted.
 */
const valuesByKey = (
    locale: string,
    app: LocaleApp,
    session?: ClientSession
): Promise<Map<string, string>> =>
    localeEntryModel
        .find({ locale, app })
        .session(session ?? null)
        .select({ key: 1, value: 1, _id: 0 })
        .lean<{ key: string; value: string }[]>()
        .exec()
        .then((rows) => new Map(rows.map(({ key, value }) => [key, value])));

/**
 * A language's revision as it stands — what a write that changed nothing answers with. Bumping
 * instead would make every client re-download a dictionary that did not move.
 */
const currentRevision = (tag: string, session?: ClientSession): Promise<number> =>
    localeModel
        .findOne({ tag })
        .session(session ?? null)
        .select({ revision: 1 })
        .lean<{ revision?: number }>()
        .exec()
        .then((language) => language?.revision ?? 0);

/** Insert one entry, and bump — in one transaction, so no import's fence can fall between. */
const createEntry = (
    locale: string,
    app: LocaleApp,
    input: EntryInput
): Promise<{ entry: LocaleEntryDocument; revision: number }> =>
    withTransaction((session) =>
        entryBase
            .create({ locale, app, ...input }, session)
            .then((entry) =>
                bumpRevision(locale, session).then((revision) => ({ entry, revision }))
            )
    );

/**
 * Change one entry's value, and bump — or, for the value it already holds, neither. One
 * transaction. A query update rather than `save()`: the driver re-runs the callback on a transient
 * conflict (the language row is the hot spot), and a document already saved by the first run
 * would make the retry's `save()` a silent no-op that still bumps.
 *
 * The same value is answered before the `If-Match` check: the change asked for is already made.
 *
 * @throws {PreconditionFailedError} when the open `If-Match` no longer names the entry's version
 */
const saveEntryValue = (
    entry: LocaleEntryDocument,
    value: string
): Promise<{ entry: LocaleEntryDocument; revision: number }> => {
    if (entry.value === value)
        return currentRevision(entry.locale).then((revision) => ({ entry, revision }));

    return withTransaction((session) => {
        // The driver may run this twice, and each run must compare the caller's `If-Match` again.
        rearmPrecondition();
        const fence = preconditionFilter(String(entry._id), EDIT_REVISION);

        return (
            localeEntryModel
                /**
                 * Mongoose: `returnDocument: 'after'` answers the updated row; `runValidators`
                 * keeps the schema's rules on a query update, which `save()` ran by default.
                 */
                .findOneAndUpdate(
                    { _id: entry._id, ...fence },
                    { $set: { value } },
                    { returnDocument: 'after', runValidators: true, session }
                )
                .exec()
                .then((saved) => {
                    if (!saved) {
                        if (Object.keys(fence).length > 0) throw new PreconditionFailedError();
                        throw new Error(`locale entry ${String(entry._id)} no longer exists`);
                    }
                    return bumpRevision(entry.locale, session).then((revision) => ({
                        entry: saved,
                        revision
                    }));
                })
        );
    });
};

/** Remove one entry, and bump — in one transaction. */
const removeEntry = (entry: LocaleEntryDocument): Promise<number> =>
    withTransaction((session) =>
        entryBase.deleteOne(entry, session).then(() => bumpRevision(entry.locale, session))
    );

/**
 * Write a whole set of entries, and bump once for the batch — unless the batch changed nothing,
 * so the same import sent twice leaves the revision where the first one put it.
 *
 * `replace` also deletes every key the caller did not send; a `null` value deletes its key under
 * either mode (a `null` for a key that is not stored removes nothing). One `bulkWrite` rather than a loop of upserts: five hundred keys is the
 * size an import actually arrives in.
 *
 * One transaction holds all of it: the fence on the caller's `If-Match`, the diff against what is
 * stored, the upsert, the removal and the bump. `replace` promises the removed keys are gone, and
 * a bump outside the transaction would leave a window where a stale import's tag still matches.
 * An import that changes nothing is still fenced: RFC 9110 §13.1.1 evaluates the condition before
 * the method, whether or not the method ends up writing.
 *
 * @throws {PreconditionFailedError} when the open `If-Match` no longer names the language's revision
 */
const importEntries = (
    locale: string,
    app: LocaleApp,
    inputs: EntryChange[],
    { replace }: { replace: boolean }
): Promise<{ counts: ImportCounts; revision: number }> =>
    withTransaction(async (session) => {
        /**
         * The driver re-runs this callback on a transient conflict; each run must compare the
         * caller's `If-Match` again, or the retry would write unchecked over the conflicting edit.
         */
        rearmPrecondition();
        await fenceRevision(locale, session);

        const existing = await valuesByKey(locale, app, session);
        const incoming = new Map(
            inputs.flatMap(({ key, value }): [string, string][] =>
                value === null ? [] : [[key, value]]
            )
        );
        const nulled = inputs.filter(({ value }) => value === null).map(({ key }) => key);

        const removedKeys = [
            ...(replace ? [...existing.keys()].filter((key) => !incoming.has(key)) : []),
            ...nulled.filter((key) => existing.has(key))
        ];
        /**
         * Only what actually differs is written — `timestamps` would otherwise stamp `updatedAt` on
         * an unchanged row, and "updated" would count keys re-sent with the value they already had.
         */
        const changedEntries = [...incoming].filter(([key, value]) => existing.get(key) !== value);

        /**
         * `bulkWrite` is a write, outside Mongoose's global `maxTimeMS` on purpose: its size is the
         * caller's own bounded body, and cutting a transaction's write short is worse than waiting.
         */
        if (changedEntries.length > 0)
            await localeEntryModel.bulkWrite(
                changedEntries.map(([key, value]) => ({
                    updateOne: {
                        filter: { locale, app, key },
                        /**
                         * `bulkWrite` runs no query hook, so the word's version is moved here; a
                         * word the import creates starts at 1.
                         * https://mongoosejs.com/docs/api/model.html#Model.bulkWrite()
                         */
                        update: {
                            $set: { value },
                            $setOnInsert: { locale, app, key },
                            $inc: { [EDIT_REVISION]: 1 }
                        },
                        upsert: true
                    }
                })),
                { session }
            );

        if (removedKeys.length > 0)
            await localeEntryModel
                .deleteMany({ locale, app, key: { $in: removedKeys } }, { session })
                .exec();

        const created = changedEntries.filter(([key]) => !existing.has(key)).length;
        const counts = {
            created,
            updated: changedEntries.length - created,
            removed: removedKeys.length
        };

        return {
            counts,
            revision: await (changedEntries.length + removedKeys.length > 0
                ? bumpRevision(locale, session)
                : currentRevision(locale, session))
        };
    });

/** What a language's own delete cascaded into, per collection. */
export interface LocaleCascadeCounts {
    /** Dictionary entries removed. */
    entries: number;
    /** Translation rows removed — every entity's row in this locale, across every `entityType`. */
    translations: number;
}

/**
 * Remove a language and every string translated into it — its dictionary entries AND its
 * translation rows.
 *
 * The cascade this collection has instead of a foreign key: both reference the language by tag,
 * so removing it alone would leave an orphan row set the next language of that tag would silently
 * inherit.
 *
 * Both cascades go FIRST, the language row LAST — interrupted before it, the surviving language
 * keeps stale rows; interrupted after either cascade but before the language row, it is briefly
 * empty, which is the state the caller asked for anyway.
 */
const deleteLocaleCascade = (locale: LocaleDocument): Promise<LocaleCascadeCounts> =>
    Promise.all([
        localeEntryModel.deleteMany({ locale: locale.tag }).exec(),
        translationModel.deleteMany({ locale: locale.tag }).exec()
    ]).then(([{ deletedCount: entries }, { deletedCount: translations }]) =>
        localeBase.deleteOne(locale).then(() => ({ entries, translations }))
    );

/** Base CRUD repository over the translations collection. No `searchable`: never listed by filter. */
const translationBase = createRepository<TranslationDocument, Translation>(translationModel, {
    transform: applyTranslationTransform
});

/**
 * Every language but the default this entity has a row for, sorted by locale so a response is
 * byte-stable. The default language is the entity's own text: a row in it (left over from before
 * the default changed, or from an older write) is ignored here like in every other lookup.
 */
const findEntityTranslations = (
    entityType: string,
    entityId: string
): Promise<TranslationDocument[]> =>
    translationModel
        .find({ entityType, entityId, locale: { $ne: getFallbackLocale() } })
        .sort({ locale: 1 })
        .lean<TranslationDocument[]>()
        .exec();

/** One entity's row in one locale, or `null` when it has none yet. */
const findEntityLocale = (
    entityType: string,
    entityId: string,
    locale: string,
    session?: ClientSession
): Promise<TranslationDocument | null> =>
    // Mongoose: `.session(null)` is "no transaction".
    translationModel
        .findOne({ entityType, entityId, locale })
        .session(session ?? null)
        .exec();

/**
 * The tags whose entity text is SERVED: every language switched on, except the default one. The
 * default language is the entity's own text, never a row: a row in it is ignored, so it can never
 * shadow that text. A language's draft text is written but not served: every read path below reads
 * only these rows, the way the manifest and the dictionary drop the language itself.
 *
 * An allow-list, not a deny-list of the switched-off: a row whose language no longer exists (a
 * delete racing a write, the cascade is not transactional) is served by nothing. Languages are a
 * handful of rows, so this is one tiny query.
 *
 * @param draftTag - the one draft language a staff preview may also read, if any
 */
const servedTags = (draftTag?: string): Promise<string[]> =>
    localeModel
        /**
         * A draft preview adds ONE tag to the allow-list, and only while its row exists: a
         * deleted draft has no row, so nothing is served for it.
         */
        .distinct(
            'tag',
            draftTag ? { $or: [{ active: true }, { tag: draftTag }] } : { active: true }
        )
        .exec()
        .then((active) => [...new Set(active)].filter((tag) => tag !== getFallbackLocale()));

/**
 * {@link findEntityTranslations} limited to the languages the deployment serves — see {@link servedTags}.
 * What a message that outlives its entity copies the names from.
 */
const findServedEntityTranslations = (
    entityType: string,
    entityId: string
): Promise<TranslationDocument[]> =>
    servedTags().then((served) =>
        translationModel
            .find({ entityType, entityId, locale: { $in: served } })
            .sort({ locale: 1 })
            .lean<TranslationDocument[]>()
            .exec()
    );

/**
 * A page's translated fields, one indexed `$in` query resolving every entity at once — the query
 * `kernel/translation.ts`'s translation port resolves reads through, and the primitive a future
 * read-path decorator batches a whole page against.
 *
 * `localeCandidates` is `[exact, base, fallback]`, most specific first (see
 * `localeCandidatesFor`); merging walks it in REVERSE so a more specific locale's fields overwrite
 * a less specific one's, field by field — not row by row, since a locale may have translated only
 * some of an entity's fields. The fallback (default) language never has rows, so its entry matches
 * nothing: the entity's own columns are that language, and the caller lays rows over them.
 */
const resolveEntityFields = (
    entityType: string,
    entityIds: string[],
    localeCandidates: string[],
    draftTag?: string
): Promise<Map<string, TranslationFields>> =>
    servedTags(draftTag)
        .then((served) =>
            translationModel
                .find({
                    entityType,
                    entityId: { $in: entityIds },
                    locale: {
                        $in: localeCandidates
                            .map((candidate) => canonicalLocale(candidate))
                            .filter((tag) => served.includes(tag))
                    }
                })
                .select({ entityId: 1, locale: 1, fields: 1, _id: 0 })
                .lean<Pick<TranslationDocument, 'entityId' | 'locale' | 'fields'>[]>()
                .exec()
        )
        .then((rows) => {
            const byEntity = new Map<string, Map<string, TranslationFields>>();
            for (const row of rows) {
                const byLocale = byEntity.get(row.entityId) ?? new Map<string, TranslationFields>();
                byLocale.set(row.locale, row.fields);
                byEntity.set(row.entityId, byLocale);
            }

            const leastSpecificFirst = localeCandidates
                .map((tag) => canonicalLocale(tag))
                .toReversed();

            const resolved = new Map<string, TranslationFields>();
            for (const [entityId, byLocale] of byEntity) {
                const merged: TranslationFields = {};
                for (const locale of leastSpecificFirst) {
                    const fields = byLocale.get(locale);
                    if (fields) Object.assign(merged, fields);
                }
                resolved.set(entityId, merged);
            }

            return resolved;
        });

/**
 * Every entity whose translated `fields` match a search pattern, in the caller's locale chain —
 * the query free-text search unions with an entity's own (fallback-language) match, so searching
 * in Italian finds an entity whose Italian row is the only place the word appears.
 *
 * `pattern` arrives already built — `toSearchPattern` from `@infrastructure/persistence/search`,
 * the same escaping every other free-text filter in the app uses — so this file never touches raw
 * caller input.
 *
 * @returns entity ids, deduplicated; an id can match through more than one locale in the chain
 */
const findEntityIdsByFieldMatch = (
    entityType: string,
    fields: readonly string[],
    pattern: string,
    localeCandidates: string[],
    draftTag?: string
): Promise<string[]> =>
    servedTags(draftTag)
        .then((served) =>
            translationModel
                .find({
                    entityType,
                    locale: {
                        $in: localeCandidates
                            .map((candidate) => canonicalLocale(candidate))
                            .filter((tag) => served.includes(tag))
                    },
                    $or: fields.map((field) => ({
                        [`fields.${field}`]: { $regex: pattern, $options: 'i' }
                    }))
                })
                .select({ entityId: 1, _id: 0 })
                .lean<{ entityId: string }[]>()
                .exec()
        )
        .then((rows) => [...new Set(rows.map((row) => row.entityId))]);

/**
 * A stable digest of a fields map, for {@link TranslationDocument.sourceDigest}.
 *
 * Keys are sorted before hashing: `fields` is written and read as a plain object with no
 * guaranteed key order, and two writes of the same content in a different order must produce the
 * same digest — otherwise every save of the entity's text would mark every translation outdated.
 */
export const deriveSourceDigest = (fields: TranslationFields): string =>
    createHash('sha256')
        .update(JSON.stringify(fields, Object.keys(fields).toSorted()))
        .digest('hex');

/**
 * Write one entity's one-locale row, field by field (RFC 7396) — created if it had none. A string
 * sets that field, `null` unsets it, a field the change-set does not name keeps what it has, so a
 * write to one field of a locale never costs the others.
 *
 * `sourceDigest` is the caller's job to compute (see {@link deriveSourceDigest}): the repository
 * has no opinion on what "the source" means, that is `services/translations.ts`'s reading of the
 * entity's own text.
 */
const upsertEntityLocale = (
    entityType: string,
    entityId: string,
    locale: string,
    fields: Record<string, string | null>,
    origin: TranslationOrigin,
    translatedBy: string | undefined,
    sourceDigest: string | undefined,
    session?: ClientSession
): Promise<TranslationDocument> => {
    /**
     * `fields.<name>` paths: the field is a `Mixed` map, so a dotted `$set` touches one key only.
     * A `null` in `fields` clears that key, which `setAndUnset` reads as `undefined`.
     */
    const { $set, $unset } = setAndUnset(
        Object.fromEntries(
            Object.entries(fields).map(([name, value]) => [`fields.${name}`, value ?? undefined])
        )
    );

    return translationModel
        .findOneAndUpdate(
            { entityType, entityId, locale },
            {
                $set: { ...$set, origin, translatedBy, sourceDigest },
                ...($unset ? { $unset } : {}),
                $setOnInsert: { entityType, entityId, locale }
            },
            { upsert: true, returnDocument: 'after', session }
        )
        .exec();
};

/**
 * Unset the translator on every translation one account wrote: the text stays, the person goes
 * (GDPR Art. 17 for the staff member who typed it). `timestamps: false`, since forgetting a name
 * is not an edit of the translation.
 *
 * @param userId - the erased account's id
 * @param session - joins the clear to the erasure's transaction
 */
const forgetTranslator = (userId: string, session: ClientSession): Promise<void> =>
    translationModel
        .updateMany(
            { translatedBy: userId },
            { $unset: { translatedBy: 1 } },
            { session, timestamps: false }
        )
        .exec()
        .then(() => undefined);

/** Delete one entity's one-locale row — a `null` in a PATCH. A no-op if it never existed. */
const removeEntityLocale = (
    entityType: string,
    entityId: string,
    locale: string,
    session?: ClientSession
): Promise<void> =>
    translationModel
        .deleteOne({ entityType, entityId, locale })
        .session(session ?? null)
        .exec()
        .then(() => undefined);

/**
 * Delete every locale's row of these entities — an owner's hard delete or erasure taking its
 * translations with it, in the same operation. Backs the `kernel/translation.ts` translation
 * port's `removeAll`.
 *
 * @param session - joins the delete to the caller's transaction; omitted, it stands alone
 * @returns how many rows were removed
 */
const removeEntityTranslations = (
    entityType: string,
    entityIds: readonly string[],
    session?: ClientSession
): Promise<number> =>
    translationModel
        .deleteMany({ entityType, entityId: { $in: [...entityIds] } })
        .session(session ?? null)
        .exec()
        .then(({ deletedCount }) => deletedCount);

/**
 * Both contracts are written out rather than inferred. Mongoose's `Query` generics are large
 * enough that TypeScript refuses to serialize the inferred shape at an export boundary (TS7056)
 * once a base repository is spread into an object — the same reason `Repository` itself is a
 * named interface. Naming them doubles as the one place to read what each collection can do.
 */

/** The languages. */
export const localeRepository: Repository<LocaleDocument, Language> & {
    findByTag: (tag: string) => Promise<LocaleDocument | null>;
    list: (scope?: Record<string, unknown>) => Promise<LocaleDocument[]>;
    listInactiveTags: () => Promise<string[]>;
    listActiveTags: () => Promise<string[]>;
    bumpRevision: (tag: string) => Promise<number>;
    deleteLocaleCascade: (locale: LocaleDocument) => Promise<LocaleCascadeCounts>;
} = {
    ...localeBase,
    // The route names a language by its tag, so the precondition is keyed by the tag, not `_id`.
    save: (document, session) =>
        fencedSave(
            document,
            () => document.save(session ? { session } : undefined),
            normalizeTag(document.tag)
        ),
    findByTag,
    list,
    listInactiveTags,
    listActiveTags,
    bumpRevision,
    deleteLocaleCascade
};

/** The words. */
export const localeEntryRepository: Repository<LocaleEntryDocument, LocaleEntry> & {
    countEntriesByLocale: () => Promise<Map<string, number>>;
    listEntries: (locale: string, app: LocaleApp) => Promise<LocaleEntryDocument[]>;
    listEntriesByApp: (app: LocaleApp) => Promise<LocaleEntryDocument[]>;
    listKeys: (locale: string, app: LocaleApp) => Promise<string[]>;
    createEntry: (
        locale: string,
        app: LocaleApp,
        input: EntryInput
    ) => Promise<{ entry: LocaleEntryDocument; revision: number }>;
    saveEntryValue: (
        entry: LocaleEntryDocument,
        value: string
    ) => Promise<{ entry: LocaleEntryDocument; revision: number }>;
    removeEntry: (entry: LocaleEntryDocument) => Promise<number>;
    importEntries: (
        locale: string,
        app: LocaleApp,
        inputs: EntryChange[],
        options: { replace: boolean }
    ) => Promise<{ counts: ImportCounts; revision: number }>;
} = {
    ...entryBase,
    countEntriesByLocale,
    listEntries,
    listEntriesByApp,
    listKeys,
    createEntry,
    saveEntryValue,
    removeEntry,
    importEntries
};

/** User-authored content, one row per (entityType, entityId, locale). */
export const translationRepository: Repository<TranslationDocument, Translation> & {
    findEntityTranslations: (
        entityType: string,
        entityId: string
    ) => Promise<TranslationDocument[]>;
    findServedEntityTranslations: (
        entityType: string,
        entityId: string
    ) => Promise<TranslationDocument[]>;
    findEntityLocale: (
        entityType: string,
        entityId: string,
        locale: string,
        session?: ClientSession
    ) => Promise<TranslationDocument | null>;
    resolveEntityFields: (
        entityType: string,
        entityIds: string[],
        localeCandidates: string[],
        draftTag?: string
    ) => Promise<Map<string, TranslationFields>>;
    findEntityIdsByFieldMatch: (
        entityType: string,
        fields: readonly string[],
        pattern: string,
        localeCandidates: string[],
        draftTag?: string
    ) => Promise<string[]>;
    upsertEntityLocale: (
        entityType: string,
        entityId: string,
        locale: string,
        fields: Record<string, string | null>,
        origin: TranslationOrigin,
        translatedBy: string | undefined,
        sourceDigest: string | undefined,
        session?: ClientSession
    ) => Promise<TranslationDocument>;
    removeEntityLocale: (
        entityType: string,
        entityId: string,
        locale: string,
        session?: ClientSession
    ) => Promise<void>;
    removeEntityTranslations: (
        entityType: string,
        entityIds: readonly string[],
        session?: ClientSession
    ) => Promise<number>;
    forgetTranslator: (userId: string, session: ClientSession) => Promise<void>;
} = {
    ...translationBase,
    findEntityTranslations,
    findServedEntityTranslations,
    findEntityLocale,
    resolveEntityFields,
    findEntityIdsByFieldMatch,
    upsertEntityLocale,
    removeEntityLocale,
    removeEntityTranslations,
    forgetTranslator
};
