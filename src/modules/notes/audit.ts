/**
 * @module
 * In any module: the audit actions it emits, declared by augmentation so the app-wide union grows
 * with the modules that are enabled — see `AuditActionMap` in
 * `src/infrastructure/observability/audit.ts` for why.
 * Here: create, update, status change, delete and cover change of a note, listed in `rules.yaml`.
 *
 * @see docs/operate/winston.md#audit-events
 */

import { notesAuditActions } from './rules.generated';

/** The audit action vocabulary this module owns, generated from `rules.yaml`. */
export { notesAuditActions } from './rules.generated';

/** Registers this module's actions into the app-wide `AuditActionMap` union. */
declare module '@infrastructure/observability/audit' {
    interface AuditActionMap {
        notes: (typeof notesAuditActions)[keyof typeof notesAuditActions];
    }
}
