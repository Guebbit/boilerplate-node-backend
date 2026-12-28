/**
 * @module
 * The two collections behind the OVERRIDE tier — both dictionaries' runtime edits. Nothing here is
 * ever AWAITED on the request path: `t()` reaches the backend app's rows only through an
 * overlay `@infrastructure/i18n` rebuilds at boot, on a timer, and after a write. Mongo down or a
 * malformed key costs only that overlay going stale, never a request failing to resolve its own
 * copy. See `openapi.yaml` for the tier split.
 */

import { model, Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';
import { LocaleDirection, TranslationOrigin } from '@types';
import type { Language, LocaleEntry, Translation } from '@types';
import { CreateLocaleBody } from '@api/schemas.zod';
import { trimmedInto } from '@infrastructure/http/schemas';
import { EDIT_REVISION, revisionPlugin } from '@infrastructure/persistence/revision-plugin';
import { applySerialization } from '@infrastructure/persistence/serialize';
import { carryVersion, etagOf, versionOf } from '@infrastructure/persistence/versioning';
import { baseLanguage, canonicalLocale, canonicalLocaleSetter } from '@infrastructure/i18n';
import type { TranslationOrigin as KernelTranslationOrigin } from '@kernel/translation';
import type { SameMembers } from '@types';

/**
 * Compile-time proof that the kernel's `TranslationOrigin` (it cannot read this module's contract)
 * and the contract's enum of the same name list the same members.
 */
export const ORIGINS_MATCH_CONTRACT: SameMembers<KernelTranslationOrigin, TranslationOrigin> = true;

/**
 * A display name that survives being trimmed. Shared by `post-locale.ts` and `update-locale.ts`.
 * `minLength: 1` in `openapi.yaml` accepts a single space, which Mongoose then trims to `""` at a
 * `required: true` column; trimming first piles the contract's own bounds on the trimmed value, so
 * a blank name is refused at validation with a field-named error.
 */
export const localeDisplayName = trimmedInto(CreateLocaleBody.shape.name);

/**
 * A BCP 47 tag the way every lookup and write in this module compares it: trimmed, in its
 * canonical spelling (`pt-br` -> `pt-BR`). The one place that decision is made, so a caller
 * reading a stray space or a mismatched case as "unknown language" is a bug in the caller, not a
 * second definition of "normalized" to keep in sync with this one.
 *
 * Never throws: a tag that cannot be parsed comes back trimmed, and validation refuses it.
 */
export const normalizeTag = (tag: string): string => canonicalLocale(tag.trim());

/**
 * The primary language subtag of a BCP 47 tag, lower-case: `pt-BR` → `pt`, `es` → `es`.
 *
 * Normalized here as well as by the schema, because the seeds call it directly and do not go
 * through a Mongoose setter.
 */
export const deriveBaseLanguage = (tag: string): string => baseLanguage(normalizeTag(tag));

/**
 * Mongoose document type for a registered language. Overrides the generated `Language`'s dates and
 * drops the three fields the manifest derives from the tiers (`apps`, `source`, `entryCount`).
 */
export interface LocaleDocument
    extends
        Omit<Language, 'id' | 'createdAt' | 'updatedAt' | 'apps' | 'source' | 'entryCount'>,
        Document {
    createdAt?: Date;
    updatedAt?: Date;
}

/** Mongoose document type for one translated string. */
export interface LocaleEntryDocument
    extends Omit<LocaleEntry, 'id' | 'createdAt' | 'updatedAt' | 'etag'>, Document {
    createdAt?: Date;
    updatedAt?: Date;
}

/** Mongoose document type for one entity's translated fields, in one locale. */
export interface TranslationDocument
    extends Omit<Translation, 'id' | 'createdAt' | 'updatedAt' | 'outdated'>, Document {
    createdAt?: Date;
    updatedAt?: Date;
}

/** Mongoose model type for the languages collection. */
export type LocaleModel = Model<LocaleDocument>;

/** Mongoose model type for the entries collection. */
export type LocaleEntryModel = Model<LocaleEntryDocument>;

/** Mongoose model type for the translations collection. */
export type TranslationModel = Model<TranslationDocument>;

/** The languages. */
export const localeSchema = new Schema<LocaleDocument, LocaleModel>(
    {
        /**
         * Canonical on write (`pt-BR`), because BCP 47 is case-insensitive and Mongo is not: `pt-BR`
         * and `pt-br` are one language and must not be two rows. The unique index below is what
         * makes that a database guarantee rather than a hope, and it can only compare bytes.
         */
        tag: {
            type: String,
            required: true,
            set: canonicalLocaleSetter,
            trim: true
        },
        /**
         * The ISO 639-1 code at the front of `tag`, kept as its own column and always derived —
         * never supplied — by `deriveBaseLanguage`. Worth a column, not a `split('-')` per call
         * site, because it is what an "everything Portuguese" query groups on.
         */
        baseLanguage: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },
        name: {
            type: String,
            required: true,
            trim: true
        },
        nativeName: {
            type: String,
            required: true,
            trim: true
        },
        direction: {
            type: String,
            enum: Object.values(LocaleDirection),
            default: LocaleDirection.ltr
        },
        /**
         * Inactive means invisible to every PUBLIC route — absent from the manifest, 404 on the
         * dictionary. One flag, and deliberately not two: "hidden" and "draft" are the same state
         * here, and if a language ever needs to be published-but-hidden that is a second field
         * rather than a reinterpretation of this one.
         */
        active: {
            type: Boolean,
            default: true
        },
        /**
         * Bumped on any write to this language's entries; a client re-fetches only when the
         * manifest reports a higher revision than the one it holds. The bump lives in the
         * repository (see `./repository`), so no service path can change an entry without moving
         * it.
         */
        /**
         * No `min: 0` — `repository.ts#bumpRevision` only ever moves this by `$inc: { revision: 1
         * }`, which Mongoose never validates against `min`/`max`. The field is monotonic by
         * construction (starts at 0, +1 forever), so nothing here can actually go negative.
         */
        revision: {
            type: Number,
            default: 0
        }
    },
    {
        timestamps: true
    }
);

/**
 * The edit counter behind the language's `ETag` and `If-Match` — see
 * `@infrastructure/persistence/revision-plugin`. Not `revision`: that field counts dictionary
 * writes and keeps its own meaning.
 */
localeSchema.plugin(revisionPlugin);

/**
 * Derived on every save so the column cannot drift from `tag` — a hook rather than an assignment
 * in `createLanguage`, since every write path (tests and one-off scripts included) must derive it.
 * `pre('validate')`, not `pre('save')`, because `required: true` is checked at validation time.
 */
localeSchema.pre('validate', function derivesBaseLanguage() {
    if (this.tag) this.baseLanguage = deriveBaseLanguage(this.tag);
});

/**
 * Named explicitly, not derived: Mongo identifies an index by name as much as by key, so a derived
 * name is one refactor away from leaving the old index in place and building a second copy of it.
 *
 * UNIQUE on tag: a language is created by check-then-insert, so only the database can refuse two
 * concurrent creations of `es`.
 */
localeSchema.index({ tag: 1 }, { name: 'locales_tag', unique: true });

/** The words. One row per (language, app, key). */
export const localeEntrySchema = new Schema<LocaleEntryDocument, LocaleEntryModel>(
    {
        /**
         * The language's `tag`, stored as a string rather than an ObjectId reference — the read
         * this collection exists for ("every row for `es`") needs no join. Referential integrity
         * is enforced elsewhere: deleting a language cascades its entries in one repository call.
         */
        locale: {
            type: String,
            required: true,
            set: canonicalLocaleSetter,
            trim: true
        },
        /**
         * Whose dictionary this row overrides — an app id, see `./apps`. Part of the row's
         * IDENTITY (see the unique index below), not a label: two apps may both declare a
         * top-level `generic`, so a key alone cannot tell them apart.
         *
         * A plain string, not an enum: which apps exist is configuration (`./apps`), and the
         * service refuses an unknown one with 422 before a row is written.
         */
        app: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },
        /**
         * Flat and dotted (`products.list.title`), stored AS A STRING. The alternative — one
         * document per language with a nested `messages` object — turns `$set` on one key into
         * three levels of Mongo nesting, a trap that bites once and keeps biting.
         */
        key: {
            type: String,
            required: true,
            trim: true
        },
        /**
         * `default: ''` rather than `required: true`: an empty translation is a legitimate row —
         * a key added by an import and not yet translated — and `required` on a String rejects the
         * empty string. The contract still requires the field on the wire, which the default
         * guarantees.
         */
        value: {
            type: String,
            default: ''
        }
    },
    {
        timestamps: true
    }
);

/** The edit counter behind the entry's `etag` and its PUT's `If-Match`. */
localeEntrySchema.plugin(revisionPlugin);

/**
 * UNIQUE, so a duplicate key is a database guarantee, not a service-layer hope: two concurrent
 * imports of the same key would otherwise both read "absent".
 *
 * `app` sits in the middle, not the end: a compound index serves any PREFIX of its keys, so
 * this one answers both `find({ locale, app })` (the per-download read) and `find({ locale })`
 * (the admin listing) without a scan. No separate `locale`-only index for that reason.
 */
localeEntrySchema.index(
    { locale: 1, app: 1, key: 1 },
    { name: 'localeEntries_locale_app_key', unique: true }
);

/**
 * One entity's words in one language — `product` in V1, generic across whatever else a module's
 * `translatables` manifest entry declares. `entityId` is a plain string, not an ObjectId
 * reference: this collection is generic across entity types with no shared id shape to assume.
 */
export const translationSchema = new Schema<TranslationDocument, TranslationModel>(
    {
        entityType: {
            type: String,
            required: true,
            trim: true
        },
        entityId: {
            type: String,
            required: true
        },
        locale: {
            type: String,
            required: true,
            set: canonicalLocaleSetter,
            trim: true
        },
        /**
         * `Mixed` rather than a typed sub-schema: which keys are valid depends on the
         * `translatables` registry entry for `entityType`, which this collection has no way to
         * see (see `openapi.yaml`'s note on why the shape stays generic on the wire too).
         * Validated by the service before a write, not by the schema.
         */
        fields: {
            type: Schema.Types.Mixed,
            required: true,
            default: () => ({})
        },
        // The digest of the entity's own text when this row was written — see `deriveSourceDigest` in `./repository`.
        sourceDigest: {
            type: String
        },
        origin: {
            type: String,
            enum: Object.values(TranslationOrigin),
            default: TranslationOrigin.human
        },
        translatedBy: {
            type: String
        }
    },
    {
        timestamps: true
    }
);

/**
 * UNIQUE on (entityType, entityId, locale) — the row's whole identity. Every locale is a row,
 * including the fallback one, with no separate "is this the source" flag. `entityId` sits in the
 * middle, not `entityType`, because a lookup for one entity's
 * every locale (`{ entityType, entityId }`) is the read this collection exists for, and a compound
 * index serves any PREFIX of its keys.
 */
translationSchema.index(
    { entityType: 1, entityId: 1, locale: 1 },
    { name: 'translations_entity_locale', unique: true }
);

/** Normalizes a serialized language: `_id` → `id`, drops `__v`. */
export const applyLocaleTransform = applySerialization(localeSchema);

/** Normalizes a serialized entry, for the lean results `search()` returns. */
export const applyLocaleEntryTransform = applySerialization(localeEntrySchema, {
    after: (serialized) => {
        /**
         * The version as a tag with no digest: a tag inside a body cannot digest that body, and
         * `If-Match` compares the version only. A row stored before entries had a counter reads as
         * 0, as the check reads it, and carries it, so the header can be built from this object.
         */
        const version = versionOf(serialized) ?? 0;
        carryVersion({ [EDIT_REVISION]: version }, serialized);
        serialized.etag = etagOf(version, '');
    }
});

/** Normalizes a serialized translation row. */
export const applyTranslationTransform = applySerialization(translationSchema);

/** Language model entrypoint. */
export const localeModel = model<LocaleDocument, LocaleModel>('Locale', localeSchema);

/**
 * Entry model entrypoint. One row per (language, app, key) — the stored dictionary, as opposed
 * to `LocaleMessages`, which is the flat map assembled from these rows and served to a client.
 *
 * Mongoose derives the collection name by lowercasing and pluralising, so this is `localeentries`
 * on disk — the same derivation that gives `audit-logs` its `auditlogs`.
 */
export const localeEntryModel = model<LocaleEntryDocument, LocaleEntryModel>(
    'LocaleEntry',
    localeEntrySchema
);

/** Translation model entrypoint. Mongoose collection name: `translations`. */
export const translationModel = model<TranslationDocument, TranslationModel>(
    'Translation',
    translationSchema
);
