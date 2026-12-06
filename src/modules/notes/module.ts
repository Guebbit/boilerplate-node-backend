/**
 * @module
 * In any module: the manifest below is everything this module asks the application to do for it.
 * Each optional capability is one entry here plus its own files, and each can be deleted alone.
 * Here: a small note with an owner and a draft, published, archived life. It is the module to
 * copy when you start a new domain, and the anchor of the core tests.
 *
 * It SHOULD stay standalone: it depends on no module, and no module depends on it. Its shape
 * SHOULD NOT change lightly, because the copies and the tests rest on it. Nothing enforces this;
 * it is a strong alert, not a rule.
 *
 * Capability       Files                                      Manifest entry
 * ---------------  -----------------------------------------  ---------------------------
 * events           ./events.ts                                  (emitted by ./services/transition.ts)
 * rate limits      ./rate-limits.ts                             rateLimits
 * webhook          ./events.ts, the webhooks catalogue          publicEvents
 * translations     (the repository's `translatable`)            translatables
 * cover image      ./services/cover.ts, ./controllers/put-note-cover.ts  imageTargets
 * sitemap          ./sitemap.ts                                 sitemapSources
 * typed setting    ./config.ts                                  config
 * demo seed        ../../../scenarios/<name>.ts               (the scenario table)
 * metrics, probes, analytics   ./metrics.ts, ./probes.ts, ./analytics.ts   (found by name)
 * action endpoint   ./services/transition.ts, ./controllers/post-note-event.ts   (the route)
 * capabilities     ./services/actions.ts, ./domain/lifecycle.ts  (`actions` on the wire)
 * idempotent create  `idempotencyKey` in ./routes.ts             (the route)
 *
 * Instead see: `orders` for a step-up-gated key (`override:Order`), a scheduled job and a CSV
 * export; `users` for PII at rest and soft delete; `payments` for an outbound port.
 *
 * @see docs/understand/modules.md#the-module-template
 */

import path from 'node:path';
import type { AppModule, PublicEventTarget } from '@kernel/registry';
import type { DomainEventMap } from '@kernel/events';
import { notesConfig } from './config';
import { NOTE_IMAGE_COLLECTION } from './services/cover';
import { NOTE_PUBLISHED } from './events';
import { collectPersonalData, eraseForUser } from './services/personal-data';
import { notesRateLimits } from './rate-limits';
import { noteTranslationFieldRules } from './model';
import { noteRepository } from './repository';
import { router } from './routes';
import { notesSitemapSource } from './sitemap';

/**
 * The public (webhook-visible) events: `webhooks` projects them through `kernel/registry.ts`'s
 * registry, so it never imports this module by name.
 */
const publicEvents: Readonly<Record<string, PublicEventTarget>> = {
    [NOTE_PUBLISHED]: {
        toPublicEvent: (payload: DomainEventMap[typeof NOTE_PUBLISHED]) => ({
            eventType: 'note.published',
            data: { noteId: payload.noteId, title: payload.title }
        })
    }
};

/** This module's manifest entry. */
export default {
    name: 'notes',
    mounts: [{ basePath: '/notes', routes: router }],
    config: [notesConfig.slice],
    rateLimits: notesRateLimits,
    publicEvents,
    // The published notes, listed in the sitemap through `kernel/registry.ts`, so `sitemap` never imports this module.
    sitemapSources: { notes: notesSitemapSource },
    // Where the image pipeline writes a finished digest back, keyed by the job's `collection`.
    imageTargets: { [NOTE_IMAGE_COLLECTION]: { writeback: noteRepository.writebackImage } },
    // `title` is the default-language column; other languages live in `locales`' own rows, which go with the note.
    translatables: {
        note: {
            collection: 'notes',
            cacheTag: 'notes',
            ...noteRepository.translatable,
            fieldRules: noteTranslationFieldRules
        }
    },
    // An export lists the person's notes and their titles in the served languages; an erasure deletes the notes and every translated title, inside its transaction.
    personalData: [
        {
            section: 'notes',
            collect: collectPersonalData,
            erase: ({ userId }, session) => eraseForUser(userId, session)
        }
    ],
    locales: path.join(__dirname, 'locales')
} satisfies AppModule;
