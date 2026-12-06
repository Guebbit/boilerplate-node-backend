/**
 * @module
 * The module registry: what turns the list in `src/modules.ts` into a running application.
 *
 * A module is a typed value, not a folder convention — everything it needs the application to do
 * *for* it is declared in one object. Modules are listed explicitly rather than discovered from
 * the filesystem, so the list stays statically typed and enabling a domain is a one-line edit.
 *
 * @see docs/understand/modules.md#the-manifest
 */

import type { Router } from 'express';
import type { ZodObject, ZodType } from 'zod';
import type { ClientSession } from 'mongoose';
import { assertModuleConfig } from '@kernel/module-config';
import type { ConfigSlice } from '@infrastructure/config/define';
import { markDomainEventsWired } from '@kernel/events';
import type { AccountView, Config, RateLimitBudget } from '@types';
import type { AuditAction } from '@infrastructure/observability/audit';
import type { ReencryptReport } from '@infrastructure/security/reencrypt';
import type { JobKind } from '@infrastructure/adapters/job-kinds';

/**
 * A module's writeback for the image digest pipeline — how the worker (or the no-broker inline
 * fallback) turns a finished digest into a persisted `imageUrl`/`thumbnailUrl` on ITS collection.
 *
 * `infrastructure/adapters/image.worker.ts` may not import `src/modules/*` (see
 * docs/understand/image-processing.md#architecture), so it cannot call a module's repository
 * directly. A module registers this instead, keyed under `imageTargets` on its manifest, and the
 * worker resolves it by the `collection` string its job payload carries.
 */
export interface ImageTarget {
    /**
     * Write the digested urls onto the document named by `documentId`, but ONLY if it still names
     * `key` as its `pendingImageKey`. That guard is what makes a stale or duplicate job delivery
     * (redelivered after a crash, or superseded by a second upload) a no-op instead of an
     * overwrite, and what turns a deleted document into a detectable miss rather than a write to
     * nothing.
     *
     * @param documentId - the target document's id
     * @param key - the quarantine key this digest was produced from
     * @param urls - the promoted image and thumbnail urls to persist
     * @returns whether a document actually matched and was updated
     */
    writeback: (
        documentId: string,
        key: string,
        urls: { imageUrl: string; thumbnailUrl: string }
    ) => Promise<boolean>;
}

/**
 * A module's own queue consumer — the same "app tier sees every module, infrastructure sees none
 * of them" split {@link ImageTarget} is built around, generalized to a whole consumer instead of
 * one writeback callback. `infrastructure/adapters/queue.ts`'s `consumeFromQueue` cannot be called
 * from inside a module's own `module.ts` (that would run the moment the module is imported, before
 * `app/workers.ts` has decided whether the broker is even enabled); a module registers the
 * declaration instead, keyed under `consumers`, and `app/workers.ts` is what actually calls
 * `consumeFromQueue` for each one it collects.
 *
 * `handler` is written as a method, not a property, on purpose: every module's job payload is a
 * different generated type, and only a method member lets each one keep its own — a property
 * function type would force every handler down to `unknown`, unlike {@link ImageTarget.writeback},
 * whose signature is genuinely identical for every module that has one.
 */
export interface ModuleConsumer {
    /** Queue name to consume from — one of `WORKER_CHANNELS` (`@types`, generated). */
    queue: string;

    /**
     * What this queue's jobs wait on, which decides the worker process that takes them: `external`
     * for I/O (a subscriber's endpoint), `heavy` for CPU or memory (an export).
     *
     * @see docs/understand/rabbitmq.md#job-kinds
     */
    kind: JobKind;

    /** Handler called for each message. Return true to ack, false to PARK — a permanent business rejection, never retried. Throw instead for a transient failure, which nacks and retries. */
    handler(message: unknown): Promise<boolean>;

    /**
     * The contract schema this queue's messages must satisfy, from `@types`'s generated
     * validators — see `infrastructure/adapters/queue.ts`'s `ConsumeOptions.schema`. Required: the
     * handler is given the parsed output, never the raw message.
     */
    schema: ZodType;

    /** Number of unacknowledged messages allowed at once. Default: 1 — see `ConsumeOptions.prefetch`. */
    prefetch?: number;

    /**
     * For work that keeps its OWN durable row (a webhook delivery): sends what the broker would
     * have carried, straight from those rows. The worker runs it while the broker is down, so the
     * work is neither held twice nor left waiting for the broker. Work without a row of its own
     * leaves it out and is held in the `jobs` fallback queue instead.
     */
    fallbackSweep?: () => Promise<void>;
}

/**
 * A module's declaration that one of its collections carries user-authored content a translation
 * write needs to validate against and invalidate the cache of.
 *
 * `kernel/translation.ts`'s translation resolver cannot import `src/modules/*` either (same wall
 * as {@link ImageTarget}: it cannot be an import from one module into `locales`, per
 * docs/understand/modules.md and `boundaries/dependencies` in `eslint.config.ts`). A module registers
 * this instead, keyed under `translatables` on its manifest by the `entityType` string a
 * translation row and the `/translations/{entityType}/{id}` route both use.
 */
export interface TranslatableTarget {
    /** The mongo collection the entity lives in. */
    collection: string;

    /**
     * The entity's edit counter (its version) when `entityId` currently names a real document on
     * {@link collection}, or `undefined` when it names none. Read before ANY translation write, so
     * a missing entity answers the contract's declared 404 instead of writing orphan translation
     * rows first; and it is the version the translations' `ETag` is derived from. Supplied by the
     * OWNING module, same reasoning as {@link sourceOf}: `locales` cannot resolve the target's
     * Mongoose model by collection name to read this itself.
     *
     * @param entityId - the id exactly as it arrived on the request path — may be malformed
     * @returns the counter (`0` for a row that has none yet), or `undefined` for no such document
     */
    revisionOf: (entityId: string) => Promise<number | undefined>;

    /**
     * The cache tag `invalidateCache` must clear when a translation write lands. The precedent is
     * `infrastructure/adapters/image.worker.ts`, which already clears a module's cache tag from
     * outside the module that owns it.
     */
    cacheTag: string;

    /**
     * The entity's own text in the default language, field by field: the source every translation
     * is a copy of, and what an out-of-date check digests. Supplied by the OWNING module, like the
     * rest, so `locales` never finds the target's Mongoose model by collection name.
     *
     * @param entityId - the id exactly as it arrived on the request path — may be malformed
     * @param fields - the translatable field names ({@link fieldRules}'s keys)
     * @param session - reads inside the caller's transaction, so a write just made is seen
     * @returns the fields the document holds a string for (an absent field has no key), or
     *   `undefined` when `entityId` names no document
     */
    sourceOf: (
        entityId: string,
        fields: readonly string[],
        session?: ClientSession
    ) => Promise<Record<string, string> | undefined>;

    /**
     * Stamps this entity's own document as edited, so its version (the `ETag`) moves. A translation
     * edit changes rows OUTSIDE the document — without this, an editor holding the old tag could
     * still replace the translations another editor just wrote. Supplied by the OWNING module, like the rest.
     * `session` joins the write to the caller's transaction, so the rows and the tag move together.
     *
     * @returns `false` when the document is gone: the caller writes nothing, since a row saved
     *   for it would be an orphan. Only for a save with no fence: with an `If-Match` open, a
     *   missing row throws `PreconditionFailedError` (412) instead.
     */
    markEdited: (entityId: string, session?: ClientSession) => Promise<boolean>;

    /**
     * The rules for ONE locale's fields, taken from the OWNING module's own write contract: the
     * PATCH body's field itself, or the locale entry of its `translations` map. Its keys are the
     * translatable fields (a key outside it is a 422), and parsing against it is the generic
     * door's whole value check, so that door cannot land what the entity's own door would refuse.
     * A field these rules do not make nullable can never be cleared, in any locale.
     *
     * REQUIRED, for the same reason as `personalData`: a module cannot compile without answering.
     */
    fieldRules: ZodObject<Record<string, ZodType<string | null | undefined>>>;
}

/**
 * One domain event, turned into the public (webhook-visible) event `webhooks` should fan out —
 * or `undefined` when this particular payload isn't one. A status-change event is why this is a
 * projection rather than a rename: it becomes one public name or another depending on `to`,
 * and neither for any other transition, so there is no single public name to declare up front.
 */
export interface PublicEventProjection {
    /** The public event name a subscription filters on — `GET /webhooks/events`' catalogue. */
    eventType: string;

    /** The public event's payload, exactly as a subscriber receives it under the envelope's `data`. */
    data: Record<string, unknown>;
}

/**
 * A module's declaration that firing one of its domain events is also a public, webhook-visible
 * integration event.
 *
 * `webhooks/services/publish.ts` may not import the modules that publish (the
 * boundary the module groups draw) — the same wall {@link ImageTarget} and
 * {@link TranslatableTarget} are built around — so it cannot know which domain events exist to
 * listen for. A module registers this instead, keyed under `publicEvents` on its manifest by the
 * DOMAIN event name, and `webhooks` subscribes to every one it collects generically, through
 * {@link resolvePublicEvents}, instead of importing each event's name constant by hand.
 *
 * `payload` is typed `never`, the same trick `kernel/events.ts`'s own handler map uses: a
 * registry entry is stored once per domain event and called back with whatever that event's real
 * payload turns out to be, so nothing here can name a single concrete payload type. The OWNING
 * module still gets full type safety at the point it writes `toPublicEvent` itself, because a
 * function typed to take one concrete payload is assignable into a `(payload: never) => …` slot.
 */
export interface PublicEventTarget {
    /**
     * @param payload - the domain event's payload, exactly as `emitDomainEvent` published it
     * @returns the public event to fan out, or `undefined` to fire nothing for this payload
     */
    toPublicEvent: (payload: never) => PublicEventProjection | undefined;
}

/**
 * One address a sitemap lists: a page of the paired frontend, under the language segment.
 */
export interface SitemapEntry {
    /** The page's path under `/<locale>/`; `''` is the home page. */
    path: string;
    /** When the page's content last changed, when that is known. */
    lastmod?: Date;
}

/**
 * A module's declaration of the pages it adds to the sitemap, in runs the sitemap sizes itself.
 *
 * `sitemap` may not import the modules whose pages it lists (the wall {@link ImageTarget} and
 * {@link TranslatableTarget} are built around), so a module registers this instead, keyed under
 * `sitemapSources` on its manifest by a name of 1 to 32 lowercase letters (`products`), and `sitemap`
 * builds its files from every one it collects through {@link resolveSitemapSources}.
 */
export interface SitemapSource {
    /** How many pages the source lists right now; the sitemap sizes its files from it. */
    count: () => Promise<number>;
    /**
     * One run of the source, in a stable order.
     *
     * @param page - 1-based run number
     * @param size - how many pages a run holds
     */
    page: (page: number, size: number) => Promise<SitemapEntry[]>;
}

/**
 * Who a data-subject export or erasure is about. `email` because one module (`tasks`: a contact
 * message can predate the account) also matches its rows by address, not only by id.
 */
export interface PersonalDataSubject {
    userId: string;
    email: string;
    /**
     * Whether the account has proved it controls `email`. A section that matches rows by address
     * rather than by id must answer only when this is true: anyone can sign up with a stranger's
     * address, and an export of what that address once wrote is a disclosure to whoever typed it
     * (GDPR Art. 12(6) — verify identity before disclosing).
     */
    emailVerified: boolean;
    /**
     * The moment an erasure counts from, when it is not now: set only by `ops:reapply-erasures`,
     * which erases an account again on a restored database and must keep the ORIGINAL date. Only
     * the erasure ledger reads it today (its row's `at` and expiry); no other section's clock
     * starts from the erasure. Absent: the erasure is happening now.
     */
    erasedAt?: Date;
    /**
     * The address a change of email is waiting on, unconfirmed. Set only on an ERASURE's subject,
     * so a section that matches by address can find what a mail job still addressed to it holds.
     * Never on an export's: nobody proved they control it.
     */
    pendingEmail?: string;
    /**
     * The address the account held before its last change, still valid for the undo link. Set only
     * on an ERASURE's subject, for the same reason as {@link pendingEmail}.
     */
    previousEmail?: string;
}

/**
 * One scheduled job: a unit of background work cron runs on a schedule. Declared once, on the
 * module that owns the work (or in `src/app/jobs.ts` for work that belongs to no module);
 * `npm run regenerate` derives `docker/crontab` from it, and `npm run job <name>`
 * (`scripts/ops/run-job.ts`) is the one runner. Deleting a module deletes its jobs with it.
 *
 * @see docs/reference/ops.md#scheduled-jobs
 */
export interface JobDeclaration {
    /** `reap:*` for what deletes or scrubs, `sweep:*` for what retries or drains. Unique repo-wide. */
    name: string;

    /** Five-field cron expression, in the container's time zone (UTC). */
    schedule: string;

    /** What it does, in one line — the comment above its `docker/crontab` entry. */
    summary: string;

    /**
     * Seconds without a success before the stale-job alerts fire (`job_stale_after_seconds`);
     * `'none'` opts the job out. Absent: two days. A job that does not run daily declares it.
     */
    staleAfter?: number | 'none';

    /**
     * The work itself, run once connected. May resolve anything: the runner discards it. Idempotent
     * by contract, since a missed or overlapping run must cost nothing.
     */
    run: () => Promise<unknown>;

    /**
     * Whether the sweep needs the database BEFORE it starts. `false` for a filesystem sweep that
     * never touches Mongo: it runs first and connects afterwards, only to record its outcome, so a
     * Mongo outage cannot block a cleanup that never needed it. Default `true`.
     */
    connectFirst?: boolean;

    /**
     * Run under a lease so only one runner at a time does the work — for a job that can outlast
     * its interval, or whose double run is costly. The lease records the job's outcome itself.
     */
    lease?: { ttlMs: number };
}

/**
 * What one module holds about one person, for a data-subject export (GDPR Art. 15 and 20).
 *
 * `infrastructure/adapters/*` and the kernel itself may not import `src/modules/*` — the same wall
 * {@link ImageTarget} and {@link TranslatableTarget} are built around — so `account`, which
 * assembles the export, cannot read every sibling's data directly either without importing them
 * all, which is exactly the cycle risk this manifest field removes. A module declares its own
 * section instead; `account/module.ts`'s own `onRegistered` hook resolves every enabled module's
 * sections once the list is known, the way `locales` builds its `translatables` lookup.
 */
export interface PersonalDataSection {
    /** The key this section takes in the export envelope — matches the contract's property name. */
    section: string;

    /** Everything this module holds about the subject, already in wire shape. */
    collect: (subject: PersonalDataSubject) => Promise<unknown>;

    /**
     * Erase this section's rows for one subject, given the session a hard delete's
     * transaction is running in — every write inside must take `{ session }`, or it commits
     * outside the transaction and survives a rollback the rest of the erasure didn't.
     *
     * Optional, unlike {@link collect}: a section with nothing here is folded into the erasing
     * module's own row (there is no second collection to touch), not a gap — `resolvePersonalDataErasers`
     * skips it rather than calling a no-op.
     *
     * May resolve to an {@link AfterErase}: work that must wait for the commit, because it is
     * not a database write that can roll back (a hold released, an outside call canceled).
     */
    erase?: PersonalDataEraser;

    /**
     * Drop what an inactive account no longer needs, keeping the account itself: the twin of
     * {@link erase} without the transaction. Must be idempotent — the account is stamped minimised
     * only once every hook succeeded, so a failure is retried on the next run.
     *
     * Optional: most sections hold nothing a quiet account should lose. See
     * docs/understand/data-retention.md#inactive-accounts-minimise-don-t-delete.
     */
    minimise?: PersonalDataMinimiser;
}

/** One module's minimise hook, resolved and ready to call for an inactive account. */
export type PersonalDataMinimiser = (userId: string) => Promise<void>;

/**
 * Work a module's {@link PersonalDataSection.erase} defers until the erasure transaction has
 * committed. Runs only on a commit, never on a rollback; a failure is logged by the caller and
 * never undoes an erasure that already happened.
 */
export type AfterErase = () => Promise<void>;

/**
 * One module's erase hook, resolved and ready to call inside a hard delete's transaction.
 * Resolves to its {@link AfterErase}, if it has one.
 */
export type PersonalDataEraser = (
    subject: PersonalDataSubject,
    session: ClientSession
) => Promise<AfterErase | undefined> | Promise<void>;

/**
 * One router and the URL prefix it is served under.
 */
export interface RouteMount {
    /** Mount point, e.g. `/notes`; `/` mounts at the root. */
    basePath: string;

    /** The express router, mounted at `basePath`. */
    routes: Router;
}

/**
 * Everything a module declares about itself.
 *
 * Keep this small: a field only one module ever fills belongs behind that module's own barrel, and
 * a field nothing reads at runtime is a comment with extra syntax. What a module depends on is its
 * `import` statements; how it relates to a sibling is prose, and belongs in the docblock above the
 * manifest where a reader will actually meet it.
 *
 * @see docs/understand/modules.md#the-manifest
 */
export interface AppModule {
    /** Registry identity. Must match the folder name under `src/modules/`. */
    name: string;

    /**
     * The routers this module serves, each under its own base path, e.g.
     * `[{ basePath: '/notes', routes: router }]`. Absent on a module that owns a collection but
     * no URL of its own — a domain reachable only through another module's endpoints, or through
     * no endpoint at all.
     *
     * Several entries when one module owns operations that sit under another resource's URL (a
     * note's action owned by another module, mounted at `/notes`). The first entry is the
     * module's own; `rawBodyPaths` is relative to it.
     */
    mounts?: readonly RouteMount[];

    /**
     * What this module serves from the WORKER process (`src/worker.ts`), on the worker's own port.
     * Only what an operator or a scraper must reach there: today, `observability`'s Prometheus
     * scrape, because two alert counters move only in the worker. Never a domain route: the worker
     * has no request pipeline (no session, no rate limit, no locale), so a route that needs one
     * belongs in `mounts`.
     */
    workerMounts?: readonly RouteMount[];

    /**
     * Attach this module's domain-event handlers. Called once at boot, after every module is known,
     * so a handler may safely reference any sibling.
     */
    subscribe?: () => void;

    /**
     * Runs once, right after {@link subscribe} — every enabled module is known by then, so a
     * module that needs a cross-module lookup (`locales`' `translatables`, `account`'s
     * `personalData` sections) can resolve it itself here instead of `app.ts` collecting it and
     * handing it in by name — `app.ts` imports neither `locales` nor `account` for this.
     *
     * Also where a module installs its own kernel port (an auth resolver, a translation port, a
     * locale override provider, an audit sink) — calling it here, not at module-file import
     * time, means importing this file does not enable the port: only a module `registerModules`
     * is actually given runs its `onRegistered`.
     *
     * @param modules - every enabled module, in registration order
     */
    onRegistered?: (modules: readonly AppModule[]) => void;

    /**
     * Absolute path to this module's `locales/` directory, holding one `<locale>.json` per language
     * it contributes.
     *
     * A path rather than loaded dictionaries, so a module never enumerates languages: the supported
     * list is a deployment decision and a module supplies whichever of them it has a file for.
     * `app.ts` passes these to `registerLocaleDirectories` before `i18next.init()`.
     */
    locales?: string;

    /**
     * Absolute path to this module's `templates/` directory, holding the EJS email/PDF templates
     * it owns: its mails and its documents. Deleting the
     * module deletes its templates with it: they live beside the module that renders them, not in
     * a shared folder, so `rm -rf` on a module leaves nothing behind with no owner. `app.ts`
     * passes these to `registerTemplateDirectories` before the first request that could render one. `shared/templates/layouts` holds only include PARTIALS no template is
     * ever resolved BY NAME, so it is not collected here — every template reaches it directly, by
     * its own fixed path, the same way `shared/contracts` is reached by the bundler.
     */
    templates?: string;

    /**
     * This module's {@link ImageTarget}s, keyed by the `collection` string an
     * `ImageDigestJobPayload` names. Most modules have none; a module whose documents can carry an
     * uploaded image registers one entry per such collection.
     */
    imageTargets?: Readonly<Record<string, ImageTarget>>;

    /**
     * This module's own queue consumers — see {@link ModuleConsumer}. Most modules have none; a
     * module that owns a queue registers one entry per queue it drains, so deleting the module is
     * enough to stop that queue meaning anything, with nothing left to also delete in
     * `app/workers.ts`.
     */
    consumers?: readonly ModuleConsumer[];

    /**
     * This module's {@link TranslatableTarget}s, keyed by the `entityType` string a translation
     * row and the `/translations/{entityType}/{id}` route both use. Most modules have none; a
     * module whose documents carry user-authored content registers one entry per such collection.
     */
    translatables?: Readonly<Record<string, TranslatableTarget>>;

    /**
     * This module's {@link PublicEventTarget}s, keyed by the domain event name each one projects
     * from — see {@link resolvePublicEvents}. Most modules have none; a module whose domain events
     * are also part of `webhooks`' public catalogue registers one entry per such event.
     */
    publicEvents?: Readonly<Record<string, PublicEventTarget>>;

    /**
     * This module's {@link SitemapSource}s, keyed by the source name the sitemap's files carry
     * (`/sitemap/<source>-<page>.xml`): 1 to 32 lowercase letters only. Most modules have none; a module
     * with public pages a search engine should find registers one entry per kind of page.
     */
    sitemapSources?: Readonly<Record<string, SitemapSource>>;

    /**
     * What this module adds to `GET /config`, the answer a client reads before it has a session.
     * `app/config-routes.ts` merges every module's answer with the kernel's own (`supportEmail`),
     * so the route names no module. The members must be the ones this module's own
     * `openapi.root.yaml` adds to the contract's `Config`, so a build without the module neither
     * answers nor declares them. Rejecting fails the whole answer, as it did when the route read
     * the service itself. Most modules add nothing.
     *
     * @see docs/build/contract-fragmentation-other-bundles.md#extending-another-modules-contract
     */
    publicConfig?: () => Promise<Partial<Config>>;

    /**
     * What this module adds to the account answer: `GET /account` and the three sign-in answers
     * (`AuthTokens.account`). `account` merges every module's answer for the signed-in person, so it
     * names no module. The members must be the ones this module's own `openapi.root.yaml` adds to the
     * contract's `AccountView`, the same rule as {@link publicConfig}, so a build without the module
     * neither answers nor declares them. Rejecting fails the whole answer. Most modules add nothing.
     *
     * @param userId - whose account the answer is about
     * @see docs/build/contract-fragmentation-other-bundles.md#extending-another-modules-contract
     */
    accountView?: (userId: string) => Promise<Partial<AccountView>>;

    /**
     * The totals this module adds to the observability overview, keyed by the figure's own name:
     * the answer shows it as `<module>.<name>`, see {@link resolveFigures}. Each reads a whole-number
     * total, never one person's data, from the database on every call. A rejection costs that one
     * figure, not the answer. Most modules add none.
     *
     * @see docs/modules/observability.md#overview-figures
     */
    figures?: Readonly<Record<string, () => Promise<number>>>;

    /**
     * The staff reads this module records (`admin.<resource>.viewed`), each with why staff open the
     * record, in words a data subject can read. `audit-logs` collects them: they are the actions
     * that count as a consultation in a person's data export, and the "purpose" it shows. A module
     * whose detail read calls `recordStaffRead` declares its action here, or the read is recorded
     * but never reaches the export. Most modules have none.
     *
     * @see docs/modules/audit-logs.md#the-person-can-see-who-looked
     */
    staffReadPurposes?: Readonly<Partial<Record<AuditAction, string>>>;

    /**
     * The GET reads of this module whose success body does not depend on the visitor's language,
     * as OpenAPI path templates (`/locales/apps`, `/locales/{locale}`). Each is a `setCache`
     * route that also declares `languageNeutral: true`; `locales` collects them for `attachLocale`,
     * which runs before routing and so cannot read the flag off the route.
     *
     * @see docs/understand/redis-cache-keys.md#language-neutral-routes
     */
    languageNeutralReads?: readonly string[];

    /**
     * Paths whose callers SIGN the request body, so the JSON parser must keep the bytes verbatim.
     * Relative to the first of {@link mounts}.
     *
     * Declared here rather than in `app/security.ts` because the body is consumed once, by the
     * parser the app tier installs — long before this module's own router runs. Every entry costs
     * one buffer copy per matching request, so a module should list as few as it can.
     */
    rawBodyPaths?: readonly string[];

    /**
     * This module's slices of the environment — what it reads, how each value is checked, and what
     * it cannot run without. Collected by {@link registerModules} (with every rate-limit budget in
     * {@link rateLimits}) into one boot gate that reports every mistake at once, so a typo is
     * refused at boot, never on the first request that reads it. Most modules that read a
     * variable declare one; deleting the module deletes its gate.
     *
     * @see docs/operate/configuration.md#who-owns-what
     */
    config?: readonly ConfigSlice[];

    /**
     * The states this module GUARANTEES a named scenario offers, keyed by scenario name. Each name
     * resolves to one row id — pinned in `scenarios/subjects.ts` or
     * recorded by the flow runner — and `scenarios/check.ts` holds the two lists equal in both
     * directions. Declared here rather than only inside `scenarios/` so deleting a module deletes
     * its guarantees the same way deleting its own `authorization.yaml` deletes its permission
     * keys — see `scripts/contracts/authorization-bundle.ts`.
     *
     * Absent for a module with nothing to guarantee, which is most of them, on purpose.
     */
    scenario?: Readonly<Record<string, readonly string[]>>;

    /**
     * This module's {@link RateLimitBudget}s — the data half of its own rate limiters, built into
     * the actual middleware by `buildRateLimiter`. Declared here so the generated table in
     * `docs/understand/security.md` and `tests/cross-cutting/rate-limit-budgets.test.ts` see every
     * budget without importing each module's `rate-limits.ts` by hand. Most modules have none; a
     * budget with no one owning module (the global browsing brake, the api-key budget, the upload
     * budget shared by three modules) is declared as data in infrastructure instead — see
     * `INFRASTRUCTURE_RATE_LIMITS`.
     */
    rateLimits?: readonly RateLimitBudget[];

    /**
     * The scheduled jobs this module owns — see {@link JobDeclaration}. `npm run regenerate`
     * collects every enabled module's into `docker/crontab`, so deleting
     * the module deletes its schedule.
     */
    jobs?: readonly JobDeclaration[];

    /**
     * Moves this module's encrypted fields onto the newest key of their ring, after a rotation.
     * `npm run tool -- reencrypt` runs every enabled module's, so deleting a module deletes its walk.
     * Most modules store nothing encrypted and have none.
     *
     * @see docs/understand/security.md#database-credential-and-key-rotation
     * @param dryRun - count what a real run would move, and write nothing
     */
    reencrypt?: (dryRun: boolean) => Promise<ReencryptReport>;

    /**
     * Waits for work this module started and a stopping process must not cut off (a child process, an
     * open handle). Run at shutdown, after the server drained and before the stores close;
     * `shutdownInfra` gives every module's the same slice of the teardown budget.
     * It must never reject, like `settleWithin`.
     *
     * @see docs/understand/scaling.md#graceful-shutdown
     * @param timeoutMs - the most it may wait; hung work must not hold shutdown hostage
     */
    settle?: (timeoutMs: number) => Promise<void>;

    /**
     * What this module holds about one person, for `POST /account/export` — see
     * {@link PersonalDataSection}. REQUIRED, not optional: a new module cannot compile without
     * answering. `'none'` is the explicit, reviewed answer for a module with nothing personal to
     * export (infrastructure, or a collection with no user-linked field) — a module's own
     * `personalData: 'none'` comment says why, at the point a reviewer can check it against the
     * model right beside it.
     */
    personalData: readonly PersonalDataSection[] | 'none';
}

/**
 * Entries from several modules, merged into one lookup — refusing a key two of them declare.
 * `Object.fromEntries` would keep the last silently, so one module's writeback or translatable
 * would quietly answer for another's.
 *
 * @param entries - every module's entries, in module order
 * @param label - what the key names, for the boot error
 * @throws {Error} when two entries share a key
 */
const uniqueEntries = <T>(entries: [string, T][], label: string): Record<string, T> => {
    /**
     * No prototype: a lookup by an attacker-chosen key (`constructor`, `__proto__`) finds nothing
     * instead of an inherited function.
     */
    const merged: Record<string, T> = Object.create(null) as Record<string, T>;
    for (const [key, value] of entries) {
        if (Object.hasOwn(merged, key))
            throw new Error(`Two modules declare the same ${label}: "${key}".`);
        merged[key] = value;
    }
    return merged;
};

/**
 * Every registered module's {@link ImageTarget}s, flattened into one lookup keyed by `collection`.
 *
 * Built from the passed-in list rather than importing `enabledModules` itself, for the same reason
 * {@link registerModules} takes one: this file must stay free of any `src/modules/*` import, so
 * that `infrastructure/adapters/image.worker.ts` — which needs exactly this lookup, and may not
 * import a module directly — can depend on `kernel/registry.ts` without a cycle. The app tier
 * builds the lookup once (`app/workers.ts`) and hands the worker a plain resolver function.
 *
 * @param appModules - the enabled module list
 * @throws {Error} when two modules declare the same collection
 */
export const resolveImageTargets = (
    appModules: AppModule[]
    /**
     * `| undefined` stated explicitly: `noUncheckedIndexedAccess` is off project-wide, so without
     * this a lookup by an unregistered `collection` string would type-check as always present.
     */
): Readonly<Record<string, ImageTarget | undefined>> =>
    uniqueEntries(
        appModules.flatMap((appModule) => Object.entries(appModule.imageTargets ?? {})),
        'image target collection'
    );

/**
 * Every registered module's {@link ModuleConsumer}s, flattened in declaration order.
 *
 * Built from the passed-in list for the same reason {@link resolveImageTargets} is: this file
 * must stay free of any `src/modules/*` import. `app/workers.ts` is the one place allowed to see
 * every module's `consumers` and is what actually calls `consumeFromQueue` for each.
 *
 * @param appModules - the enabled module list
 */
export const resolveConsumers = (appModules: AppModule[]): readonly ModuleConsumer[] =>
    appModules.flatMap((appModule) => appModule.consumers ?? []);

/**
 * Every registered module's {@link TranslatableTarget}s, flattened into one lookup keyed by
 * `entityType`.
 *
 * Built from the passed-in list for the same reason {@link resolveImageTargets} is: this file
 * must stay free of any `src/modules/*` import, so the translation resolver — which needs exactly
 * this lookup and may not import a module directly — can depend on `kernel/registry` without a
 * cycle. `locales/module.ts`'s own `onRegistered` hook builds the lookup once every module is
 * known, the same way `app/workers.ts` builds `imageTargets`.
 *
 * @param appModules - the enabled module list
 * @throws {Error} when two modules declare the same entity type
 */
export const resolveTranslatables = (
    appModules: readonly AppModule[]
    /**
     * `| undefined` stated explicitly: `noUncheckedIndexedAccess` is off project-wide, so without
     * this a lookup by an unregistered `entityType` string would type-check as always present.
     */
): Readonly<Record<string, TranslatableTarget | undefined>> =>
    uniqueEntries(
        appModules.flatMap((appModule) => Object.entries(appModule.translatables ?? {})),
        'translatable entity type'
    );

/**
 * Every registered module's {@link PublicEventTarget}s, flattened into one lookup keyed by domain
 * event name.
 *
 * Built from the passed-in list for the same reason {@link resolveImageTargets} is: this file must
 * stay free of any `src/modules/*` import, so `webhooks/module.ts`'s own `onRegistered` hook —
 * which needs exactly this lookup and may not import the publishing modules directly — can depend on
 * `kernel/registry` without a cycle, the same pattern `locales/module.ts` follows for
 * `translatables`.
 *
 * @param appModules - the enabled module list
 * @throws {Error} when two modules declare a `publicEvents` entry for the same domain event
 */
export const resolvePublicEvents = (
    appModules: readonly AppModule[]
    /**
     * `| undefined` stated explicitly: `noUncheckedIndexedAccess` is off project-wide, so without
     * this a lookup by an unregistered domain event name would type-check as always present.
     */
): Readonly<Record<string, PublicEventTarget | undefined>> =>
    uniqueEntries(
        appModules.flatMap((appModule) => Object.entries(appModule.publicEvents ?? {})),
        'public event domain name'
    );

/**
 * Every registered module's {@link SitemapSource}s, flattened into one lookup keyed by source name.
 *
 * Built from the passed-in list for the same reason {@link resolvePublicEvents} is: this file must
 * stay free of any `src/modules/*` import, so `sitemap/module.ts`'s own `onRegistered` hook can
 * depend on `kernel/registry` without a cycle.
 *
 * @param appModules - the enabled module list
 * @throws {Error} when two modules declare the same source, or a name is not 1 to 32 lowercase letters
 * (it is a route parameter, so a hyphen or a digit would make the address ambiguous)
 */
export const resolveSitemapSources = (
    appModules: readonly AppModule[]
    /**
     * `| undefined` stated explicitly: `noUncheckedIndexedAccess` is off project-wide, so without
     * this a lookup by an unregistered source name would type-check as always present.
     */
): Readonly<Record<string, SitemapSource | undefined>> =>
    uniqueEntries(
        appModules.flatMap((appModule) =>
            Object.entries(appModule.sitemapSources ?? {}).map(
                ([name, source]): [string, SitemapSource] => {
                    if (!/^[a-z]{1,32}$/.test(name))
                        throw new Error(
                            `Module "${appModule.name}" declares the sitemap source "${name}": a name is 1 to 32 lowercase letters.`
                        );
                    return [name, source];
                }
            )
        ),
        'sitemap source'
    );

/**
 * Every registered module's {@link AppModule.staffReadPurposes}, merged into one lookup keyed by
 * audit action. Built from the passed-in list for the same reason {@link resolvePublicEvents} is.
 *
 * @param appModules - the enabled module list
 * @throws {Error} when two modules declare the same staff-read action
 */
export const resolveStaffReadPurposes = (
    appModules: readonly AppModule[]
): Readonly<Record<string, string>> =>
    uniqueEntries(
        appModules.flatMap((appModule) =>
            // `Object.entries` loses the action key type; the values are the purpose strings.
            Object.entries(appModule.staffReadPurposes ?? {}).map(
                ([action, purpose]): [string, string] => [action, purpose]
            )
        ),
        'staff-read action'
    );

/**
 * Every registered module's {@link AppModule.languageNeutralReads}, in module order. Built from
 * the passed-in list for the same reason {@link resolvePublicEvents} is.
 *
 * @param appModules - the enabled module list
 * @throws {Error} when two modules declare the same path
 */
export const resolveLanguageNeutralReads = (appModules: readonly AppModule[]): string[] =>
    Object.keys(
        uniqueEntries(
            appModules.flatMap((appModule) =>
                (appModule.languageNeutralReads ?? []).map((path): [string, true] => [path, true])
            ),
            'language-neutral read'
        )
    );

/**
 * Every registered module's {@link PersonalDataSection}s, flattened in declaration order —
 * `'none'` contributes nothing.
 *
 * Built from the passed-in list for the same reason {@link resolveImageTargets} is: this file must
 * stay free of any `src/modules/*` import. `account/module.ts`'s own `onRegistered` hook builds
 * this once every module is known, the same way `locales/module.ts` builds its `translatables`
 * lookup — see `modules/account/services/personal-data-registry.ts`.
 *
 * @param appModules - the enabled module list
 */
export const resolvePersonalDataSections = (
    appModules: readonly AppModule[]
): readonly PersonalDataSection[] =>
    appModules.flatMap((appModule) =>
        appModule.personalData === 'none' ? [] : appModule.personalData
    );

/**
 * Every enabled module's {@link AppModule.accountView}, in declaration order: a module with none
 * contributes nothing.
 *
 * `account`'s `onRegistered` builds this once every module is known, the same pattern
 * {@link resolvePersonalDataSections} follows, so `account` imports no sibling to merge its answer.
 *
 * @param appModules - the enabled module list
 */
export const resolveAccountViews = (
    appModules: readonly AppModule[]
): readonly NonNullable<AppModule['accountView']>[] =>
    appModules.flatMap((appModule) => (appModule.accountView ? [appModule.accountView] : []));

/**
 * Every enabled module's {@link AppModule.figures}, merged into one lookup keyed
 * `<module>.<name>`: the prefix holds by construction, so two modules may use the same short name.
 *
 * `observability`'s `onRegistered` builds this once every module is known, the same pattern
 * {@link resolveAccountViews} follows, so it imports no sibling to read their totals.
 *
 * @param appModules - the enabled module list
 * @throws {Error} when one module name repeats a figure, through two manifests of that name
 */
export const resolveFigures = (
    appModules: readonly AppModule[]
): Readonly<Record<string, () => Promise<number>>> =>
    uniqueEntries(
        appModules.flatMap((appModule) =>
            Object.entries(appModule.figures ?? {}).map(
                ([key, read]): [string, () => Promise<number>] => [`${appModule.name}.${key}`, read]
            )
        ),
        'overview figure'
    );

/**
 * Every registered module's {@link PersonalDataSection.erase}, flattened — a section with
 * none contributes nothing, the same way `'none'` does for {@link resolvePersonalDataSections}.
 *
 * `users/module.ts`'s own `onRegistered` hook builds this once every module is known and hands it
 * to `users/services/remove.ts`'s hard-delete path, the same pattern `resolvePersonalDataSections` and
 * `account`'s registry follow — this file stays free of any `src/modules/*` import either way.
 *
 * @param appModules - the enabled module list
 */
export const resolvePersonalDataErasers = (
    appModules: readonly AppModule[]
): readonly PersonalDataEraser[] =>
    resolvePersonalDataSections(appModules).flatMap((section) =>
        section.erase ? [section.erase] : []
    );

/**
 * Every registered module's {@link PersonalDataSection.minimise}, flattened — a section with none
 * contributes nothing. Built the same way, and for the same reason, as
 * {@link resolvePersonalDataErasers}.
 *
 * @param appModules - the enabled module list
 */
export const resolvePersonalDataMinimisers = (
    appModules: readonly AppModule[]
): readonly PersonalDataMinimiser[] =>
    resolvePersonalDataSections(appModules).flatMap((section) =>
        section.minimise ? [section.minimise] : []
    );

/**
 * Every enabled module's {@link JobDeclaration}s, flattened in declaration order.
 *
 * @param appModules - the enabled module list
 */
export const resolveJobs = (appModules: AppModule[]): readonly JobDeclaration[] =>
    appModules.flatMap((appModule) => appModule.jobs ?? []);

/**
 * Every registered module's {@link RateLimitBudget}s, flattened in declaration order.
 *
 * Built from the passed-in list for the same reason {@link resolveImageTargets} is: this file
 * must stay free of any `src/modules/*` import. `docs/understand/security.md`'s generator and
 * `tests/cross-cutting/rate-limit-budgets.test.ts` both combine this with
 * `INFRASTRUCTURE_RATE_LIMITS` for the complete list.
 *
 * @param appModules - the enabled module list
 */
export const resolveRateLimits = (appModules: AppModule[]): readonly RateLimitBudget[] =>
    appModules.flatMap((appModule) => appModule.rateLimits ?? []);

/**
 * Let every module attach its domain-event handlers, then let every module run its
 * {@link AppModule.onRegistered} hook.
 *
 * Subscription is separated from mounting because a handler may fire for an event another module
 * emits while serving a request, so every subscription has to exist before the first route does.
 * `onRegistered` runs after every `subscribe`, for the same reason, plus one more: a module's own
 * `onRegistered` may itself rely on a sibling's event handler already being attached. Config is
 * asserted first, for the same "before the first route" reason.
 *
 * @param appModules - the enabled module list
 * @param appSlices - the configuration that belongs to no module — this file must stay free of any
 *   `src/app`/`src/modules/*` import, so the caller assembles it
 * @throws when {@link assertModuleConfig} refuses to boot
 */
export const registerModules = (
    appModules: AppModule[],
    appSlices: readonly ConfigSlice[] = []
): void => {
    assertModuleConfig(appModules, appSlices);
    for (const appModule of appModules) appModule.subscribe?.();
    for (const appModule of appModules) appModule.onRegistered?.(appModules);
    markDomainEventsWired();
};
