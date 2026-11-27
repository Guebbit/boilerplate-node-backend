/**
 * @module
 * In any module: the manifest below is everything this module asks the application to do for it.
 * Each optional capability is one entry here plus its own files, and each can be deleted alone.
 * Here: a small note with an owner and a draft, published, archived life. Its only job is to be
 * copied when you start a new domain, and deleted once you have your own. It depends on `users`
 * (through its barrel) for the owner's name, and nothing depends on it.
 *
 * Capability       Files                                      Manifest entry
 * ---------------  -----------------------------------------  ---------------------------
 * events + mail    ./events.ts, ./services/notify.ts, ./emails.ts, ./templates  subscribe
 * rate limits      ./rate-limits.ts                             rateLimits
 * webhook          ./events.ts, the webhooks catalogue          publicEvents
 * translations     (the repository's `translatable`)            translatables
 * cover image      ./services/cover.ts, ./controllers/put-note-cover.ts  imageTargets
 * typed setting    ./config.ts                                  config
 * demo seed        ../../../scenarios/notes.ts               (the scenario table)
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
import { onDomainEvent, type DomainEventMap } from '@kernel/events';
import { notesConfig } from './config';
import { NOTE_IMAGE_COLLECTION } from './services/cover';
import { NOTE_PUBLISHED } from './events';
import { mailOwnerOfPublished } from './services/notify';
import { collectPersonalData, eraseForUser } from './services/personal-data';
import { notesRateLimits } from './rate-limits';
import { noteTranslationFieldRules } from './model';
import { noteRepository } from './repository';
import { router } from './routes';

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
    // Attached once at boot, after every module is known, not at import time.
    subscribe: () => {
        onDomainEvent(NOTE_PUBLISHED, mailOwnerOfPublished);
    },
    // Where the image pipeline writes a finished digest back, keyed by the job's `collection`.
    imageTargets: { [NOTE_IMAGE_COLLECTION]: { writeback: noteRepository.writebackImage } },
    // `title` is the default-language column; other languages live in `locales`' own rows.
    translatables: {
        note: {
            collection: 'notes',
            cacheTag: 'notes',
            ...noteRepository.translatable,
            fieldRules: noteTranslationFieldRules
        }
    },
    // An export lists the person's notes; an erasure deletes them, inside its transaction.
    personalData: [
        {
            section: 'notes',
            collect: collectPersonalData,
            erase: ({ userId }, session) => eraseForUser(userId, session)
        }
    ],
    locales: path.join(__dirname, 'locales'),
    templates: path.join(__dirname, 'templates')
} satisfies AppModule;
